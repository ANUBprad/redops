"""REST endpoints for agent run management."""

from __future__ import annotations

from datetime import timedelta
from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession
from temporalio.client import Client as TemporalClient

from app.agents.application.run_commands import (
    CancelAgentRunCommand,
    CreateAgentRunCommand,
    GetAgentRunQuery,
    ListAgentRunsQuery,
    RetryAgentRunCommand,
)
from app.agents.application.run_handlers import (
    CancelAgentRunHandler,
    CreateAgentRunHandler,
    GetAgentRunHandler,
    ListAgentRunsHandler,
    RetryAgentRunHandler,
)
from app.agents.temporal.workflow import AgentRunWorkflow, AgentRunWorkflowInput
from app.core.config import AppConfig
from app.core.dependencies import (
    CurrentUser,
    get_config_dependency,
    get_current_user,
    get_db_session,
    get_temporal_client,
    require_current_org_membership,
    require_owned_agent_definition,
    require_owned_agent_run,
)
from app.infrastructure.database.repositories.agent_run_repository import (
    SqlAlchemyAgentRunRepository,
)
from app.kernel.exceptions.errors import BaseError
from app.schemas.agent_run import (
    AgentRunListResponse,
    AgentRunResponse,
    AgentRunSummaryResponse,
    CancelAgentRunRequest,
    CreateAgentRunRequest,
)

if TYPE_CHECKING:
    from app.agents.domain.contracts.agent_contracts import PaginatedAgentRuns
    from app.agents.domain.entities.agent_entities import AgentRun

agent_run_router = APIRouter(prefix="/agent-runs", tags=["agent-runs"])


def _get_repository(session: AsyncSession) -> SqlAlchemyAgentRunRepository:
    return SqlAlchemyAgentRunRepository(session)


def _run_to_response(run: AgentRun) -> AgentRunResponse:
    return AgentRunResponse(
        id=str(run.id),
        agent_definition_id=run.agent_definition_id,
        agent_name=run.agent_name,
        workflow_id=run.workflow_id,
        provider=run.config.profile.provider_name,
        model=run.config.profile.model_id,
        status=run.status.value,
        priority=run.priority.value,
        steps_total=run.steps_total,
        steps_completed=run.steps_completed,
        steps_failed=run.steps_failed,
        progress=run.progress,
        token_input=run.token_input,
        token_output=run.token_output,
        total_tokens=run.total_tokens,
        cost=run.cost,
        average_latency_ms=run.average_latency_ms,
        failure_reason=run.failure_summary.value if run.failure_summary is not None else None,
        version=run.version,
        started_at=run.started_at.isoformat() if run.started_at else None,
        completed_at=run.completed_at.isoformat() if run.completed_at else None,
        cancelled_at=run.cancelled_at.isoformat() if run.cancelled_at else None,
        created_at=run.created_at.isoformat(),
        updated_at=run.updated_at.isoformat(),
    )


def _run_to_summary(run: AgentRun) -> AgentRunSummaryResponse:
    return AgentRunSummaryResponse(
        id=str(run.id),
        agent_definition_id=run.agent_definition_id,
        agent_name=run.agent_name,
        provider=run.config.profile.provider_name,
        model=run.config.profile.model_id,
        status=run.status.value,
        progress=run.progress,
        steps_total=run.steps_total,
        steps_completed=run.steps_completed,
        steps_failed=run.steps_failed,
        cost=run.cost,
        started_at=run.started_at.isoformat() if run.started_at else None,
        completed_at=run.completed_at.isoformat() if run.completed_at else None,
        created_at=run.created_at.isoformat(),
    )


def _to_list_response(paginated: PaginatedAgentRuns) -> AgentRunListResponse:
    return AgentRunListResponse(
        items=[_run_to_summary(i) for i in paginated.items],
        total=paginated.total,
        page=paginated.page,
        page_size=paginated.page_size,
        total_pages=paginated.total_pages,
    )


@agent_run_router.post("", response_model=AgentRunResponse, status_code=201)
async def create_agent_run(
    body: CreateAgentRunRequest,
    request: Request,
    current_user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    org_id: str = Depends(require_current_org_membership),
    temporal_client: TemporalClient = Depends(get_temporal_client),
    config: AppConfig = Depends(get_config_dependency),
) -> AgentRunResponse:
    """Create a new agent run and schedule its execution.

    Tenant-scoped: the run is always attributed to the caller's
    organization, and a supplied parent ``agent_definition_id`` must
    belong to the caller before anything is persisted or scheduled.
    """
    if body.agent_definition_id is not None:
        try:
            await require_owned_agent_definition(body.agent_definition_id, current_user, session)
        except ValueError:
            raise HTTPException(
                status_code=404,
                detail=f"Agent not found: {body.agent_definition_id}",
            ) from None
    repo = _get_repository(session)
    handler = CreateAgentRunHandler(repo)
    command = CreateAgentRunCommand(
        agent_name=body.agent_name,
        agent_definition_id=body.agent_definition_id,
        provider=body.provider,
        model=body.model,
        tools=tuple(body.tools),
        max_steps=body.max_steps,
        timeout_seconds=body.timeout_seconds,
        project_id=org_id,
        created_by=current_user.user_id,
        tags=tuple(body.tags),
        workflow_id=body.workflow_id,
    )
    try:
        run = await handler.handle(command)
        workflow_id = f"agent-run-{run.id}"
        run.workflow_id = workflow_id
        await repo.save(run)
        # Temporal activities use independent database sessions. Commit the
        # CREATED run before starting the workflow so its queue activity can
        # reliably load it. The workflow owns the CREATED -> QUEUED transition.
        await session.commit()

        await temporal_client.start_workflow(
            AgentRunWorkflow.run,
            AgentRunWorkflowInput(
                run_id=str(run.id),
                provider_name=run.config.profile.provider_name,
                model_id=run.config.profile.model_id,
                system_prompt=run.config.profile.system_prompt or "",
                tools=run.config.tools,
                max_steps=run.config.max_steps,
            ),
            id=workflow_id,
            task_queue=config.temporal_task_queue,
            execution_timeout=timedelta(hours=1),
        )
    except BaseError as exc:
        raise HTTPException(status_code=exc.http_status, detail=str(exc)) from exc
    return _run_to_response(run)


@agent_run_router.get("", response_model=AgentRunListResponse)
async def list_agent_runs(
    agent_name: str | None = Query(default=None),
    status: str | None = Query(default=None),
    provider: str | None = Query(default=None),
    model: str | None = Query(default=None),
    search: str | None = Query(default=None),
    sort_by: str = Query(default="created_at"),
    sort_order: str = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    org_id: str = Depends(require_current_org_membership),
) -> AgentRunListResponse:
    """List agent runs with filtering, sorting, and pagination.

    Tenant-scoped: results are always limited to runs of the caller's
    owned agent definitions plus the caller's own orphan runs.
    """
    repo = _get_repository(session)
    handler = ListAgentRunsHandler(repo)
    query = ListAgentRunsQuery(
        agent_name=agent_name,
        status=status,
        provider=provider,
        model=model,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
        owner_project_id=org_id,
    )
    result = await handler.handle(query)
    return _to_list_response(result)


@agent_run_router.get("/{run_id}", response_model=AgentRunResponse)
async def get_agent_run(
    run_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    _owned: None = Depends(require_owned_agent_run),
) -> AgentRunResponse:
    """Get an agent run by ID."""
    repo = _get_repository(session)
    handler = GetAgentRunHandler(repo)
    query = GetAgentRunQuery(run_id=run_id)
    try:
        run = await handler.handle(query)
    except BaseError as exc:
        raise HTTPException(status_code=exc.http_status, detail=str(exc)) from exc
    return _run_to_response(run)


@agent_run_router.post("/{run_id}/cancel", response_model=AgentRunResponse)
async def cancel_agent_run(
    run_id: str,
    body: CancelAgentRunRequest,
    current_user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    _owned: None = Depends(require_owned_agent_run),
    temporal_client: TemporalClient = Depends(get_temporal_client),
) -> AgentRunResponse:
    """Cancel an agent run."""
    repo = _get_repository(session)
    handler = CancelAgentRunHandler(repo)
    command = CancelAgentRunCommand(
        run_id=run_id,
        reason=body.reason,
        force=body.force,
    )
    try:
        run = await handler.handle(command)
        if run.workflow_id:
            try:
                handle = temporal_client.get_workflow_handle(run.workflow_id)
                await handle.signal(AgentRunWorkflow.cancel)
            except Exception:
                pass
    except BaseError as exc:
        raise HTTPException(status_code=exc.http_status, detail=str(exc)) from exc
    return _run_to_response(run)


@agent_run_router.post("/{run_id}/retry", response_model=AgentRunResponse, status_code=201)
async def retry_agent_run(
    run_id: str,
    current_user: CurrentUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
    _owned: None = Depends(require_owned_agent_run),
    temporal_client: TemporalClient = Depends(get_temporal_client),
    config: AppConfig = Depends(get_config_dependency),
) -> AgentRunResponse:
    """Retry a failed agent run and schedule its new execution."""
    repo = _get_repository(session)
    handler = RetryAgentRunHandler(repo)
    command = RetryAgentRunCommand(run_id=run_id)
    try:
        run = await handler.handle(command)
        workflow_id = f"agent-run-{run.id}"
        run.workflow_id = workflow_id
        await repo.save(run)
        # The workflow uses its own database sessions, so the new run must
        # be committed before Temporal can start its lifecycle activities.
        await session.commit()
        await temporal_client.start_workflow(
            AgentRunWorkflow.run,
            AgentRunWorkflowInput(
                run_id=str(run.id),
                provider_name=run.config.profile.provider_name,
                model_id=run.config.profile.model_id,
                system_prompt=run.config.profile.system_prompt or "",
                tools=run.config.tools,
                max_steps=run.config.max_steps,
            ),
            id=workflow_id,
            task_queue=config.temporal_task_queue,
            execution_timeout=timedelta(hours=1),
        )
    except BaseError as exc:
        raise HTTPException(status_code=exc.http_status, detail=str(exc)) from exc
    return _run_to_response(run)

"""Tests for agent-run API workflow scheduling."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.agents.api import router
from app.agents.domain.entities.agent_entities import AgentRun
from app.agents.domain.value_objects.agent_value_objects import (
    AgentConfiguration,
    AgentProfile,
)
from app.core.dependencies import CurrentUser


@pytest.mark.asyncio
async def test_retry_agent_run_schedules_workflow_after_commit(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    run = AgentRun(
        agent_name="retry-test",
        config=AgentConfiguration(
            name="retry-test",
            profile=AgentProfile(
                provider_name="openai",
                model_id="gpt-4.1",
                system_prompt="Be precise.",
            ),
            tools=("search", "calculator"),
            max_steps=7,
        ),
    )
    events: list[str] = []
    repo = SimpleNamespace(
        save=AsyncMock(side_effect=lambda _run: events.append("save")),
    )
    handler = SimpleNamespace(handle=AsyncMock(return_value=run))
    monkeypatch.setattr(router, "_get_repository", lambda _session: repo)
    monkeypatch.setattr(router, "RetryAgentRunHandler", lambda _repo: handler)

    session = SimpleNamespace(
        commit=AsyncMock(side_effect=lambda: events.append("commit")),
    )
    temporal_client = SimpleNamespace(
        start_workflow=AsyncMock(
            side_effect=lambda *_args, **_kwargs: events.append("start_workflow"),
        ),
    )
    config = SimpleNamespace(temporal_task_queue="agents")

    response = await router.retry_agent_run(
        run_id="source-run-id",
        current_user=CurrentUser(user_id="user-1"),
        session=session,
        _owned=None,
        temporal_client=temporal_client,
        config=config,
    )

    workflow_id = f"agent-run-{run.id}"
    handler.handle.assert_awaited_once()
    repo.save.assert_awaited_once_with(run)
    session.commit.assert_awaited_once()
    temporal_client.start_workflow.assert_awaited_once()
    assert events == ["save", "commit", "start_workflow"]
    args = temporal_client.start_workflow.await_args
    assert args.args[0] is router.AgentRunWorkflow.run
    workflow_input = args.args[1]
    assert workflow_input.run_id == str(run.id)
    assert workflow_input.provider_name == "openai"
    assert workflow_input.model_id == "gpt-4.1"
    assert workflow_input.system_prompt == "Be precise."
    assert workflow_input.tools == ("search", "calculator")
    assert workflow_input.max_steps == 7
    assert args.kwargs["id"] == workflow_id
    assert args.kwargs["task_queue"] == "agents"
    assert run.workflow_id == workflow_id
    assert response.workflow_id == workflow_id
    assert response.status == "created"

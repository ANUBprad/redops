"""Tests for agent Temporal activities."""

from __future__ import annotations

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.agents.temporal import activities


@pytest.mark.asyncio
async def test_cancelled_agent_loop_uses_cancel_handler(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    run_id = "018f6f3e-7b2a-7abc-8def-0123456789ab"
    run = SimpleNamespace(id=run_id)
    repo = SimpleNamespace(find_by_id=AsyncMock(return_value=run))
    session = SimpleNamespace(commit=AsyncMock())

    class SessionContext:
        async def __aenter__(self):
            return session

        async def __aexit__(self, *_args):
            return False

    executor = SimpleNamespace(
        execute_run_sync=lambda *_args, **_kwargs: SimpleNamespace(
            success=False,
            status="cancelled",
            error="Agent run cancelled",
            final_response="",
            total_steps=1,
            total_llm_calls=1,
            total_tool_calls=0,
            total_tokens_input=12,
            total_tokens_output=0,
            total_cost_usd=0.0,
            total_duration_ms=100,
        )
    )
    monkeypatch.setattr(activities, "_agent_provider_registry", SimpleNamespace(
        resolve=lambda _provider: object(),
    ))
    monkeypatch.setattr(activities, "_get_session", SessionContext)
    monkeypatch.setattr(activities.activity, "is_cancelled", lambda: False)
    monkeypatch.setattr(activities.activity, "in_activity", lambda: False)
    monkeypatch.setattr(
        "app.agents.runtime.executor.AgentExecutor",
        lambda *_args, **_kwargs: executor,
    )
    monkeypatch.setattr(
        activities,
        "SqlAlchemyAgentRunRepository",
        lambda _session: repo,
    )
    cancel_handler = SimpleNamespace(handle=AsyncMock(return_value=run))
    fail_handler = SimpleNamespace(handle=AsyncMock(return_value=run))
    monkeypatch.setattr(
        activities,
        "CancelAgentRunHandler",
        lambda _repo: cancel_handler,
    )
    monkeypatch.setattr(
        activities,
        "FailAgentRunHandler",
        lambda _repo: fail_handler,
    )

    result = await activities.execute_agent_loop_activity(
        activities.ExecuteAgentLoopInput(
            run_id=run_id,
            provider_name="openai",
            model_id="gpt-4.1",
        )
    )

    assert result.status == "cancelled"
    cancel_handler.handle.assert_awaited_once()
    fail_handler.handle.assert_not_awaited()
    session.commit.assert_awaited_once()



@pytest.mark.asyncio
async def test_activity_persists_cancellation_before_reraising(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    run_id = "018f6f3e-7b2a-7abc-8def-0123456789ab"
    run = SimpleNamespace(id=run_id)
    repo = SimpleNamespace(find_by_id=AsyncMock(return_value=run))
    session = SimpleNamespace(commit=AsyncMock())

    class SessionContext:
        async def __aenter__(self):
            return session

        async def __aexit__(self, *_args):
            return False

    executor = SimpleNamespace(
        execute_run_sync=lambda *_args, **_kwargs: SimpleNamespace(
            success=False,
            status="cancelled",
            error="Agent run cancelled",
            final_response="",
            total_steps=0,
            total_llm_calls=0,
            total_tool_calls=0,
            total_tokens_input=0,
            total_tokens_output=0,
            total_cost_usd=0.0,
            total_duration_ms=0,
        )
    )
    monkeypatch.setattr(
        activities,
        "_agent_provider_registry",
        SimpleNamespace(resolve=lambda _provider: object()),
    )
    monkeypatch.setattr(activities, "_get_session", SessionContext)
    monkeypatch.setattr(activities.activity, "in_activity", lambda: False)
    monkeypatch.setattr(
        "app.agents.runtime.executor.AgentExecutor",
        lambda *_args, **_kwargs: executor,
    )
    monkeypatch.setattr(
        activities,
        "SqlAlchemyAgentRunRepository",
        lambda _session: repo,
    )
    cancel_handler = SimpleNamespace(handle=AsyncMock(return_value=run))
    monkeypatch.setattr(
        activities,
        "CancelAgentRunHandler",
        lambda _repo: cancel_handler,
    )

    async def cancel_on_wait(*_args, **_kwargs):
        raise asyncio.CancelledError

    monkeypatch.setattr(activities.asyncio, "wait_for", cancel_on_wait)

    with pytest.raises(asyncio.CancelledError):
        await activities.execute_agent_loop_activity(
            activities.ExecuteAgentLoopInput(
                run_id=run_id,
                provider_name="openai",
                model_id="gpt-4.1",
            )
        )

    cancel_handler.handle.assert_awaited_once()
    session.commit.assert_awaited_once()

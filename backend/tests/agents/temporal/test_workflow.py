"""Tests for agent run Temporal workflow cancellation."""

from __future__ import annotations

import asyncio
import pytest

from app.agents.temporal import workflow as workflow_module
from app.agents.temporal.workflow import AgentRunWorkflow, AgentRunWorkflowInput


@pytest.mark.asyncio
async def test_cancel_signal_cancels_running_activity_and_finalizes_run(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    workflow = AgentRunWorkflow()
    activity_calls: list[tuple[object, object]] = []

    async def execute_activity(activity, input, **_kwargs):
        activity_calls.append((activity, input))
        return None

    class CancelledActivityHandle:
        def cancel(self) -> None:
            workflow.cancel()

        def __await__(self):
            self.cancel()
            if False:
                yield None
            raise asyncio.CancelledError

    handle = CancelledActivityHandle()
    monkeypatch.setattr(workflow_module.workflow, "execute_activity", execute_activity)
    monkeypatch.setattr(
        workflow_module.workflow,
        "start_activity",
        lambda *_args, **_kwargs: handle,
    )

    result = await workflow.run(
        AgentRunWorkflowInput(
            run_id="018f6f3e-7b2a-7abc-8def-0123456789ab",
            provider_name="openai",
            model_id="gpt-4.1",
        )
    )

    assert result.status == "cancelled"
    assert handle is not None
    assert len(activity_calls) == 3
    assert activity_calls[-1][0] is workflow_module.cancel_agent_run_activity
    assert activity_calls[-1][1].force is True

"""Tests for agent run application handlers."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.agents.application.run_commands import CancelAgentRunCommand
from app.agents.application.run_handlers import CancelAgentRunHandler
from app.agents.domain.enums.agent_enums import AgentRunStatus


@pytest.mark.asyncio
async def test_cancel_handler_is_idempotent_for_cancelled_run() -> None:
    run = SimpleNamespace(status=AgentRunStatus.CANCELLED)
    repository = SimpleNamespace(
        find_by_id=AsyncMock(return_value=run),
        save=AsyncMock(),
    )
    handler = CancelAgentRunHandler(repository)

    result = await handler.handle(
        CancelAgentRunCommand(
            run_id="018f6f3e-7b2a-7abc-8def-0123456789ab",
            reason="user_cancelled",
            force=True,
        )
    )

    assert result is run
    repository.save.assert_not_awaited()

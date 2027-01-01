"""Tests for the agent LLM/tool interaction loop."""

from __future__ import annotations

import asyncio

import pytest

from app.agents.domain.tool_execution import ToolRegistry
from app.agents.runtime.agent_loop import AgentLoop, AgentLoopConfig
from app.providers.contracts.chat import ChatProvider


class HangingChatProvider(ChatProvider):
    async def chat(self, messages, *, model, options=None):
        await asyncio.Event().wait()


@pytest.mark.asyncio
async def test_agent_loop_times_out_a_stalled_provider_request() -> None:
    loop = AgentLoop(
        provider=HangingChatProvider(),
        tool_registry=ToolRegistry(),
        config=AgentLoopConfig(timeout_seconds=0.01),
    )

    result = await loop.execute("test request")

    assert result.success is False
    assert result.status == "timeout"
    assert result.error == "Agent run exceeded its configured timeout"
    assert result.total_llm_calls == 0

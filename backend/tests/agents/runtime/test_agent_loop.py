"""Tests for the agent LLM/tool interaction loop."""

from __future__ import annotations

import asyncio
import time

import pytest

from app.agents.domain.tool_execution import ToolDefinition, ToolRegistry
from app.agents.runtime.agent_loop import AgentLoop, AgentLoopConfig
from app.providers.contracts.chat import ChatProvider
from app.providers.contracts.tool_calling import ToolCallingProvider
from app.providers.models.messages import ToolCallContent
from app.providers.models.responses import ChatResponse, Usage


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



class ToolCallingOnceProvider(ToolCallingProvider):
    async def chat_with_tools(
        self, messages, *, model, tools, tool_choice=None, options=None
    ):
        return ChatResponse(
            model="test-model",
            provider="test-provider",
            usage=Usage(),
            tool_calls=(
                ToolCallContent(
                    tool_call_id="call-1",
                    name="slow_tool",
                    arguments="{}",
                ),
            ),
        )


@pytest.mark.asyncio
async def test_agent_loop_times_out_when_tool_returns_after_run_deadline() -> None:
    registry = ToolRegistry()

    def slow_tool() -> str:
        time.sleep(0.03)
        return "finished"

    registry.register(
        ToolDefinition(
            name="slow_tool",
            description="A deliberately slow test tool",
            parameters={"type": "object", "properties": {}},
        ),
        slow_tool,
    )
    loop = AgentLoop(
        provider=ToolCallingOnceProvider(),
        tool_registry=registry,
        config=AgentLoopConfig(timeout_seconds=0.01),
    )

    result = await loop.execute("test request")

    assert result.success is False
    assert result.status == "timeout"
    assert result.error == "Agent run exceeded its configured timeout"
    assert result.total_tool_calls == 1

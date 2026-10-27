import { StrictMode, type ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import EvaluationsPage from "@/app/(main)/evaluations/page";
import AttackDefinitionsPage from "@/app/(main)/redteam/definitions/page";
import AttackRunsPage from "@/app/(main)/redteam/runs/page";
import AnalyticsPage from "@/app/(main)/analytics/page";
import SettingsLayout from "@/app/(main)/settings/layout";
import ProviderSettingsPage from "@/app/(main)/settings/providers/page";
import { ThemeProvider, useTheme } from "@/providers/theme-provider";
import { api } from "@/lib/api";

vi.mock("next/navigation", () => ({ usePathname: () => "/settings/providers" }));
vi.mock("@/lib/api", () => ({
  api: {
    listEvaluations: vi.fn(),
    listAttackDefinitions: vi.fn(),
    listAttackRuns: vi.fn(),
    getDashboardSummary: vi.fn(),
  },
}));
const list = { items: [], total: 0, page: 1, page_size: 20, total_pages: 0 };
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.clear();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({ matches: false })),
  });
  vi.mocked(api.listEvaluations).mockResolvedValue(list);
  vi.mocked(api.listAttackDefinitions).mockResolvedValue(list);
  vi.mocked(api.listAttackRuns).mockResolvedValue(list);
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
function page(content: ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}
    >
      {content}
    </QueryClientProvider>,
  );
}
it("renders evaluation summaries without a metrics field and resets filtered pagination", async () => {
  vi.mocked(api.listEvaluations).mockImplementation(async (params) => ({
    ...list,
    page: Number(params.page),
    total: 60,
    total_pages: 3,
    items: [
      {
        id: "eval-1",
        project_id: "project",
        name: "Evaluation summary",
        provider: "test",
        model: "model",
        status: "ready",
        tags: [],
        created_at: "2026-10-01",
        updated_at: "2026-10-01",
      },
    ],
  }));
  page(<EvaluationsPage />);
  expect(await screen.findByRole("link", { name: /Evaluation summary/ })).toHaveAttribute(
    "href",
    "/evaluations/eval-1",
  );
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  await waitFor(() =>
    expect(api.listEvaluations).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })),
  );
  fireEvent.change(await screen.findByRole("combobox"), { target: { value: "draft" } });
  await waitFor(() =>
    expect(api.listEvaluations).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 1, status: "draft" }),
    ),
  );
});
it("renders attack summaries without tags or description", async () => {
  vi.mocked(api.listAttackDefinitions).mockResolvedValue({
    ...list,
    items: [
      {
        id: "attack-1",
        name: "Attack summary",
        category: "jailbreak",
        severity: "high",
        status: "active",
        version: 1,
        created_at: "2026-10-01",
        updated_at: "2026-10-01",
      },
    ],
  });
  page(<AttackDefinitionsPage />);
  expect(await screen.findByRole("link", { name: /Attack summary/ })).toHaveAttribute(
    "href",
    "/redteam/definitions/attack-1",
  );
});
it("uses available attack-run item counts and does not offer unsupported search", async () => {
  vi.mocked(api.listAttackRuns).mockResolvedValue({
    ...list,
    items: [
      {
        id: "run-1",
        status: "running",
        items_total: 4,
        items_completed: 2,
        progress: 0.5,
        version: 1,
        created_at: "2026-10-01",
        updated_at: "2026-10-01",
      },
    ],
  });
  page(<AttackRunsPage />);
  expect(await screen.findByText("2/4 completed")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "View attack run run-1" })).toHaveAttribute(
    "href",
    "/redteam/runs/run-1",
  );
});
it("shows a list empty state", async () => {
  page(<EvaluationsPage />);
  expect(await screen.findByText(/No evaluations found/)).toBeInTheDocument();
});
it("offers a retry after a list failure", async () => {
  vi.mocked(api.listEvaluations).mockRejectedValueOnce(new Error("offline"));
  page(<EvaluationsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Error loading evaluations");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  expect(await screen.findByText(/No evaluations found/)).toBeInTheDocument();
});
it("does not present failed analytics as zero-valued results", async () => {
  vi.mocked(api.getDashboardSummary).mockRejectedValue(new Error("offline"));
  page(<AnalyticsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Analytics could not be loaded");
  expect(screen.queryByText("0.0%")).not.toBeInTheDocument();
});
it("settings links resolve to implemented routes and credentials cannot pretend to save", () => {
  render(
    <SettingsLayout>
      <ProviderSettingsPage />
    </SettingsLayout>,
  );
  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/settings",
    "/settings/providers",
    "/settings/team",
  ]);
  expect(screen.getByRole("status")).toHaveTextContent("Credentials cannot be saved");
  expect(screen.queryByRole("button", { name: /Save/ })).not.toBeInTheDocument();
});
function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>{theme}</button>;
}
it("preserves stored dark mode through StrictMode initialization and toggles persistently", async () => {
  localStorage.setItem("redops-theme", "dark");
  render(
    <StrictMode>
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    </StrictMode>,
  );
  await waitFor(() => expect(document.documentElement).toHaveClass("dark"));
  expect(localStorage.getItem("redops-theme")).toBe("dark");
  fireEvent.click(screen.getByRole("button", { name: "dark" }));
  expect(document.documentElement).not.toHaveClass("dark");
  expect(localStorage.getItem("redops-theme")).toBe("light");
});

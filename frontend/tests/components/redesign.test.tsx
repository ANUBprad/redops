import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import DashboardPage from "@/app/(main)/dashboard/page";
import { Sidebar } from "@/components/layout/sidebar";
import { TopNav } from "@/components/layout/top-nav";
import { api } from "@/lib/api";

const state = vi.hoisted(() => ({
  pathname: "/runs/example",
  logout: vi.fn(),
  toggleTheme: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => ({ user: { name: "Test User" }, logout: state.logout }),
}));
vi.mock("@/providers/theme-provider", () => ({
  useTheme: () => ({ theme: "light", toggleTheme: state.toggleTheme }),
}));
vi.mock("@/lib/api", () => ({
  api: { getDashboardSummary: vi.fn(), listRuns: vi.fn(), getSafetyTrend: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.pathname = "/runs/example";
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.mocked(api.getDashboardSummary).mockResolvedValue({
    total_evaluations: 12,
    completed_runs: 8,
    success_rate: 80,
    average_cost: 0.125,
    average_score: 0,
    average_latency_ms: 25,
    total_token_usage: 100,
    average_safety_score: 95,
    attack_success_rate: 5,
    recent_activity: [],
  });
  vi.mocked(api.listRuns).mockResolvedValue({
    items: [
      {
        id: "run-1",
        evaluation_name: "Release check",
        status: "running",
        provider: "test",
        model: "test-model",
        items_total: 10,
        items_completed: 4,
        cost: 0.1,
      },
    ],
    total: 23,
    page: 1,
    page_size: 5,
    total_pages: 5,
  });
  vi.mocked(api.getSafetyTrend).mockResolvedValue({
    average_safety_score: 95,
    violation_rate: 5,
    pass_rate: 85,
    total_attacks: 20,
    total_violations: 1,
    safety_by_dimension: [],
  });
});
afterEach(cleanup);
function overview() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <DashboardPage />
    </QueryClientProvider>,
  );
}

describe("Redesigned overview", () => {
  it("uses API percentages, attack counts, and run links without fabricating totals", async () => {
    overview();
    expect(await screen.findByText("80.0%")).toBeInTheDocument();
    expect(screen.queryByText("8000.0%")).not.toBeInTheDocument();
    expect(await screen.findByText("20 attack items · 1 violations")).toBeInTheDocument();
    expect(screen.getByText("23 total runs · All time")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Release check" })).toHaveAttribute(
      "href",
      "/runs/run-1",
    );
    expect(screen.getByRole("progressbar", { name: "Passed attacks" })).toHaveAttribute(
      "aria-valuenow",
      "85",
    );
  });
  it("keeps safety errors distinct from empty data and retries", async () => {
    vi.mocked(api.getSafetyTrend).mockRejectedValueOnce(new Error("Unavailable"));
    overview();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Safety results could not be loaded",
    );
    expect(screen.queryByText("No attack results yet")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry safety" }));
    expect(await screen.findByText("20 attack items · 1 violations")).toBeInTheDocument();
  });
  it("offers next steps for an empty workspace without implying measured safety", async () => {
    vi.mocked(api.listRuns).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 5,
      total_pages: 0,
    });
    vi.mocked(api.getSafetyTrend).mockResolvedValue({
      average_safety_score: 100,
      violation_rate: 0,
      pass_rate: 0,
      total_attacks: 0,
      total_violations: 0,
      safety_by_dimension: [],
    });
    overview();
    expect(await screen.findByText("Your first run starts here")).toBeInTheDocument();
    expect(await screen.findByText("No attack results yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start a run" })).toHaveAttribute("href", "/runs/new");
  });
  it("shows summary failure while leaving successful runs usable", async () => {
    vi.mocked(api.getDashboardSummary).mockRejectedValue(new Error("Unavailable"));
    overview();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Overview metrics could not be loaded",
    );
    expect(await screen.findByRole("link", { name: "Release check" })).toBeInTheDocument();
  });
});

describe("Application navigation", () => {
  it("marks nested routes active and includes existing workflows", () => {
    const { rerender } = render(<Sidebar open={false} onClose={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Evaluation runs" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    for (const name of ["Datasets", "Experiments", "Profiles", "Reports", "Attack runs"])
      expect(screen.getByRole("link", { name })).toBeInTheDocument();
    state.pathname = "/runs-extra";
    rerender(<Sidebar open={false} onClose={vi.fn()} />);
    expect(screen.getByRole("link", { name: "Evaluation runs" })).not.toHaveAttribute(
      "aria-current",
    );
  });
  it("opens the native mobile dialog and closes from its navigation", () => {
    const onClose = vi.fn();
    const { rerender } = render(<Sidebar open={true} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Navigation" });
    expect(dialog).toHaveAttribute("open");
    within(dialog)
      .getByRole("link", { name: "Overview" })
      .addEventListener("click", (event) => event.preventDefault(), { once: true });
    fireEvent.click(within(dialog).getByRole("link", { name: "Overview" }));
    expect(onClose).toHaveBeenCalled();
    rerender(<Sidebar open={false} onClose={onClose} />);
    expect(dialog).not.toHaveAttribute("open");
  });
  it("connects header actions to real destinations and theme controls", () => {
    const onMenuToggle = vi.fn();
    render(<TopNav onMenuToggle={onMenuToggle} />);
    expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute(
      "href",
      "/notifications",
    );
    expect(screen.getByRole("link", { name: "Account settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark theme" }));
    expect(state.toggleTheme).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    expect(onMenuToggle).toHaveBeenCalled();
  });
});

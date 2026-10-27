"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  DollarSign,
  PlayCircle,
  Plus,
  Shield,
  Target,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import type { RunSummary } from "@/types/api";

const statusColors: Record<string, string> = {
  completed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  running: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  failed: "bg-red-500/10 text-red-700 dark:text-red-400",
  queued: "bg-amber-500/10 text-amber-800 dark:text-amber-400",
};

export default function DashboardPage() {
  const summary = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => api.getDashboardSummary({ days: 30 }),
  });
  const runs = useQuery({
    queryKey: ["dashboard-runs"],
    queryFn: () =>
      api.listRuns({ page: 1, page_size: 5, sort_by: "created_at", sort_order: "desc" }),
  });
  const safety = useQuery({
    queryKey: ["dashboard-safety"],
    queryFn: () => api.getSafetyTrend({ days: 30 }),
  });
  const s = summary.data;
  const statCards = [
    {
      title: "Total evaluations",
      value: s?.total_evaluations.toLocaleString(),
      detail: "All time",
      icon: Target,
    },
    {
      title: "Completed runs",
      value: s?.completed_runs.toLocaleString(),
      detail: "Last 30 days",
      icon: CheckCircle2,
    },
    {
      title: "Success rate",
      value: s ? s.success_rate.toFixed(1) + "%" : undefined,
      detail: "Completed runs · last 30 days",
      icon: BarChart3,
    },
    {
      title: "Average cost",
      value: s ? "$" + s.average_cost.toFixed(4) : undefined,
      detail: "Per run · last 30 days",
      icon: DollarSign,
    },
  ];
  const recentRuns = (runs.data?.items ?? []) as RunSummary[];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-primary mb-2 text-xs font-semibold tracking-[0.16em] uppercase">
            Mission control
          </p>
          <h1 className="text-3xl font-semibold sm:text-4xl">Overview</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Evaluation activity and safety results for your workspace.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted-foreground flex items-center gap-2 text-xs">
            <CalendarDays className="h-4 w-4" />
            30-day summary
          </span>
          <Button asChild>
            <Link href="/evaluations/new">
              <Plus />
              New evaluation
            </Link>
          </Button>
        </div>
      </div>

      {summary.isError ? (
        <div
          role="alert"
          className="border-destructive/25 bg-destructive/5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm"
        >
          <span>Overview metrics could not be loaded.</span>
          <Button variant="outline" size="sm" onClick={() => void summary.refetch()}>
            Retry metrics
          </Button>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy={summary.isLoading}>
        {statCards.map((card) => (
          <Card key={card.title}>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
              <CardTitle className="text-muted-foreground text-sm font-medium">
                {card.title}
              </CardTitle>
              <span className="bg-muted rounded-lg p-2">
                <card.icon className="text-muted-foreground h-4 w-4" />
              </span>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight tabular-nums">
                {summary.isLoading ? (
                  <span
                    className="bg-muted block h-9 w-24 animate-pulse rounded motion-reduce:animate-none"
                    aria-label="Loading metric"
                  />
                ) : summary.isError ? (
                  "—"
                ) : (
                  (card.value ?? "—")
                )}
              </p>
              <p className="text-muted-foreground mt-2 text-xs">{card.detail}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
        <Card className="min-w-0 overflow-hidden">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b pb-5">
            <div className="space-y-2">
              <CardTitle>Recent runs</CardTitle>
              <CardDescription>Your latest evaluation activity across all time.</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/runs">
                View all runs
                <ArrowUpRight />
              </Link>
            </Button>
          </CardHeader>
          {runs.isLoading ? (
            <LoadingState message="Loading recent runs…" />
          ) : runs.isError ? (
            <div role="alert" className="space-y-3 p-6 text-sm">
              <p>Recent runs could not be loaded.</p>
              <Button variant="outline" size="sm" onClick={() => void runs.refetch()}>
                Retry runs
              </Button>
            </div>
          ) : recentRuns.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-6 py-10 text-center">
              <span className="bg-muted mb-4 rounded-2xl p-4">
                <PlayCircle className="text-muted-foreground h-6 w-6" />
              </span>
              <h3 className="font-semibold">Your first run starts here</h3>
              <p className="text-muted-foreground mt-2 max-w-xs text-sm">
                Create an evaluation, choose your model, and put it to the test.
              </p>
              <Button variant="outline" className="mt-5" asChild>
                <Link href="/runs/new">
                  Start a run
                  <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : (
            <Table aria-label="Recent evaluation runs">
              <TableHeader>
                <TableRow>
                  <TableHead>Evaluation</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRuns.map((run) => (
                  <TableRow key={run.id}>
                    <TableCell className="min-w-44">
                      <Link href={"/runs/" + run.id} className="hover:text-primary font-medium">
                        {run.evaluation_name || "Unnamed evaluation"}
                      </Link>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {run.provider} · {run.model}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={statusColors[run.status]}>
                        {run.status.replaceAll("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell className="min-w-32">
                      <Progress
                        value={
                          run.items_total
                            ? Math.round((run.items_completed / run.items_total) * 100)
                            : 0
                        }
                        aria-label={"Progress for " + (run.evaluation_name || "Unnamed evaluation")}
                        className="h-1.5"
                      />
                      <p className="text-muted-foreground mt-2 text-xs tabular-nums">
                        {run.items_completed}/{run.items_total} items
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      $ {run.cost.toFixed(4)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {runs.data && !runs.isError && (
            <div className="text-muted-foreground bg-muted/30 flex items-center gap-2 border-t px-6 py-3 text-xs">
              <Clock className="h-3.5 w-3.5" />
              {runs.data.total.toLocaleString()} total runs · All time
            </div>
          )}
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="border-b pb-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="bg-primary/10 text-primary rounded-lg p-2">
                <Shield className="h-5 w-5" />
              </span>
              <Badge variant="outline">Last 30 days</Badge>
            </div>
            <CardTitle>Safety overview</CardTitle>
            <CardDescription>Understand your exposure to adversarial attacks.</CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            {safety.isLoading ? (
              <LoadingState message="Loading safety results…" />
            ) : safety.isError ? (
              <div role="alert" className="space-y-3 text-sm">
                <p>Safety results could not be loaded.</p>
                <Button variant="outline" size="sm" onClick={() => void safety.refetch()}>
                  Retry safety
                </Button>
              </div>
            ) : !safety.data?.total_attacks ? (
              <div className="py-4">
                <h3 className="font-medium">No attack results yet</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                  Run a red-team campaign to measure safety and identify vulnerabilities.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <p className="text-muted-foreground text-xs font-medium uppercase">
                    Safety score
                  </p>
                  <p className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">
                    {safety.data.average_safety_score.toFixed(1)}
                    <span className="text-muted-foreground text-xl">%</span>
                  </p>
                  <p className="text-muted-foreground mt-2 text-xs">
                    {safety.data.total_attacks.toLocaleString()} attack items ·{" "}
                    {safety.data.total_violations.toLocaleString()} violations
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Passed</span>
                    <span className="font-medium tabular-nums">
                      {safety.data.pass_rate.toFixed(1)}%
                    </span>
                  </div>
                  <Progress
                    value={safety.data.pass_rate}
                    aria-label="Passed attacks"
                    className="[&>div]:bg-emerald-500"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Violated</span>
                    <span className="font-medium tabular-nums">
                      {safety.data.violation_rate.toFixed(1)}%
                    </span>
                  </div>
                  <Progress value={safety.data.violation_rate} aria-label="Violated attacks" />
                </div>
              </div>
            )}
            <Button variant="outline" className="mt-6 w-full" asChild>
              <Link href="/redteam/runs/new">
                Launch red-team run
                <ArrowRight />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

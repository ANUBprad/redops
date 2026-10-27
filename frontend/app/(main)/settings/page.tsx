"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";

export default function SettingsGeneralPage() {
  return (
    <div className="space-y-6">
      <p role="note" className="text-muted-foreground text-sm">
        These settings are informational placeholders, not verified workspace configuration. Editing
        is not available here.
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Email Notifications</span>
            <Badge variant="default">Enabled</Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Slack Notifications</span>
            <Badge variant="secondary">Configure</Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Webhook Notifications</span>
            <Badge variant="secondary">Configure</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Security</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Two-Factor Authentication</span>
            <Badge variant="secondary">Not configured</Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Session Timeout</span>
            <span className="text-muted-foreground text-sm">24 hours</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">API Key Rotation</span>
            <Badge variant="default">90 days</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data Retention</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Audit Log Retention</span>
            <span className="text-muted-foreground text-sm">Indefinite</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Evaluation Data</span>
            <span className="text-muted-foreground text-sm">Indefinite</span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>RBAC Roles</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Owner</span>
            <span className="text-muted-foreground text-xs">Full access</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Admin</span>
            <span className="text-muted-foreground text-xs">Manage members & resources</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Developer</span>
            <span className="text-muted-foreground text-xs">Create & run evaluations</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Analyst</span>
            <span className="text-muted-foreground text-xs">Read & export reports</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm">Viewer</span>
            <span className="text-muted-foreground text-xs">Read-only access</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

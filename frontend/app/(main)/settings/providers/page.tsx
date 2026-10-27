import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function ProviderSettingsPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Provider Credentials</CardTitle>
      </CardHeader>
      <CardContent>
        <p role="status" className="text-muted-foreground text-sm">
          Provider credential management is not connected yet. Credentials cannot be saved from this
          page. Use your deployment’s provider configuration.
        </p>
      </CardContent>
    </Card>
  );
}

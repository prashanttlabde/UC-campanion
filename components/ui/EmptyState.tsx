import { Card } from "./Card";

export function EmptyState({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="space-y-3 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      <p>{body}</p>
      {children ? <div className="flex flex-col gap-2 pt-2">{children}</div> : null}
    </Card>
  );
}

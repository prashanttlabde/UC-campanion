export type Source = { key: string; url: string; checkedOn: string; caveat: string };

export function SourceList({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return <p className="text-sm">No public source used.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {sources.map((s) => (
        <li key={s.key}>
          <a
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-primary underline"
          >
            {s.url}
          </a>
          <span className="block">
            Checked on {s.checkedOn}. {s.caveat}
          </span>
        </li>
      ))}
    </ul>
  );
}

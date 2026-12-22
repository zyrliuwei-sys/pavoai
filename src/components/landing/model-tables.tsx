import { cn } from '@/lib/utils';

export interface ModelTable {
  title: string;
  description: string;
  columns: string[];
  /** `current` marks the row the page is about. */
  rows: { cells: string[]; current?: boolean }[];
}

/** Price and comparison tables on a video model's page. */
export function ModelTables({ tables }: { tables: ModelTable[] }) {
  return (
    <section className="sv-night sv-section px-5 sm:px-8">
      <div className="mx-auto grid max-w-[1240px] gap-16 lg:gap-24">
        {tables.map((table) => (
          <div
            key={table.title}
            className="grid min-w-0 gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16"
          >
            <div>
              <h2 className="sv-display text-[clamp(1.75rem,1.2rem+1.6vw,2.5rem)] leading-[1.12]">
                {table.title}
              </h2>
              <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-white/80">
                {table.description}
              </p>
            </div>
            <div className="min-w-0 overflow-x-auto">
              <table className="w-full border-collapse text-left text-[15px] tabular-nums">
                <thead>
                  <tr className="border-b border-white/20">
                    {table.columns.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="py-3 pr-4 align-bottom text-sm font-medium text-white/70 last:pr-0"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map(({ cells: [name, ...cells], current }) => (
                    <tr
                      key={name}
                      className={cn(
                        'border-b border-white/10',
                        current && 'text-[var(--sv-iris-bright)]'
                      )}
                    >
                      <th
                        scope="row"
                        className="py-4 pr-4 font-semibold whitespace-nowrap max-sm:text-sm"
                      >
                        {name}
                      </th>
                      {cells.map((cell, index) => (
                        <td key={index} className="py-4 pr-4 last:pr-0">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

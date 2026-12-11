import { useMemo, useState, type CSSProperties } from "react";

type SortDirection = "asc" | "desc" | ""
type Row = { id: number; name: string; amount: number; status: string; date: string }
type SortType = "string" | "number" | "date"
type SortState = { column: keyof Row; direction: Exclude<SortDirection, ""> } | null

const rows: Row[] = [
  { id: 1, name: "Acme Ltd", amount: 1200.5, status: "Settled", date: "2026-12-01" },
  { id: 2, name: "Bright Co", amount: 90, status: "Pending", date: "2026-11-28" },
  { id: 3, name: "Zen Corp", amount: 15000, status: "Failed", date: "2026-12-05" },
  { id: 4, name: "alpha Inc", amount: 450.25, status: "Settled", date: "2026-11-30" },
]

const columns: Array<{ name: keyof Row; title: string; type: SortType }> = [
    { name: "name", title: "Name", type: "string" },
    { name: "amount", title: "Amount", type: "number" },
    { name: "status", title: "Status", type: "string" },
    { name: "date", title: "Date", type: "date" },
]

function compareValues(left: unknown, right: unknown, dataType: SortType): number {
    if (dataType === "number") {
        const leftNumber = left == null ? Number.NaN : Number(left)
        const rightNumber = right == null ? Number.NaN : Number(right)
        const leftMissing = Number.isNaN(leftNumber)
        const rightMissing = Number.isNaN(rightNumber)

        // Keep null, undefined, and invalid numeric values at the end in either direction.
        if (leftMissing || rightMissing) {
            return leftMissing === rightMissing ? 0 : leftMissing ? 1 : -1
        }

        return leftNumber - rightNumber
    }

    if (dataType === "date") {
        // yyyy-mm-dd strings sort lexicographically in calendar order.
        return String(left).localeCompare(String(right))
    }

    return String(left).localeCompare(String(right), undefined, { sensitivity: "base" })
}

export default function TableWithSorting() {

    const [sort, setSort] = useState<SortState>(null)

    const sortedData = useMemo(() => {
        if (!sort) return rows

        const column = columns.find((item) => item.name === sort.column)
        if (!column) return rows

        const direction = sort.direction === "asc" ? 1 : -1
        return [...rows].sort((a, b) => {
            const comparison = compareValues(a[sort.column], b[sort.column], column.type)
            const left = a[sort.column]
            const right = b[sort.column]

            // Missing numeric values stay last; reverse only comparisons between valid values.
            if (column.type === "number" && (left == null || right == null || Number.isNaN(Number(left)) || Number.isNaN(Number(right)))) {
                return comparison
            }

            return comparison * direction
        })
    }, [sort])

    const onColumnSortingClick = (columnName: keyof Row) => {
        const direction: SortDirection = sort?.column !== columnName
            ? "asc"
            : sort.direction === "asc"
                ? "desc"
                : ""

        setSort(direction ? { column: columnName, direction } : null)
    }

    return <div style={styles.container}>
        <table style={styles.table}>
            <thead>
                <tr>{
                    columns.map(c => (
                        <th key={c.name} scope="col" style={styles.headerCell} aria-sort={sort?.column === c.name
                            ? sort.direction === "asc" ? "ascending" : "descending"
                            : "none"}>
                            <button type="button" style={styles.headerButton} onClick={() => onColumnSortingClick(c.name)}>
                                {c.title}{sort?.column === c.name ? (sort.direction === "asc" ? " ▲" : " ▼") : ""}
                            </button>
                        </th>
                    ))
                }</tr>
            </thead>
            <tbody>
                {
                    sortedData.map((row, index) => (
                        <tr key={row.id}>
                            {columns.map(c => <td key={c.name} style={{ ...styles.cell, backgroundColor: index % 2 === 1 ? "#f9fafb" : "#ffffff" }}>{c.name === "amount" ? row.amount.toFixed(2) : row[c.name]}</td>)}
                        </tr>
                    ))
                }
            </tbody>
        </table>
    </div>

}

const styles: Record<string, CSSProperties> = {
    container: { maxWidth: 800, margin: "24px auto", padding: "0 16px", overflowX: "auto" },
    table: { width: "100%", borderCollapse: "collapse", border: "1px solid #d1d5db", fontFamily: "Arial, sans-serif", fontSize: 14, color: "#1f2937" },
    headerCell: { padding: "12px 16px", border: "1px solid #d1d5db", backgroundColor: "#f3f4f6", textAlign: "left", fontWeight: 600, whiteSpace: "nowrap" },
    headerButton: { border: 0, padding: 0, background: "transparent", color: "inherit", font: "inherit", textAlign: "left", cursor: "pointer" },
    cell: { padding: "12px 16px", border: "1px solid #d1d5db" },
}


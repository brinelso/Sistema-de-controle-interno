// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { PeriodTable } from "@/components/paineis/PeriodTable";
import { HorizontalBars } from "@/components/charts/HorizontalBars";
import { IndicatorGrid } from "@/components/paineis/IndicatorGrid";

afterEach(cleanup);
const rows = [
  {
    key: "a",
    label: "Semana de 01/09 a 07/09/2026",
    values: { ganhos: 1, perdas: 0 },
  },
  {
    key: "b",
    label: "Semana de 08/09 a 14/09/2026",
    values: { ganhos: 2, perdas: 1 },
  },
  {
    key: "c",
    label: "Semana de 15/09 a 21/09/2026",
    values: { ganhos: 1, perdas: 2 },
  },
];
const columns = [
  { key: "ganhos", header: "Ganhos", tone: "success" as const },
  { key: "perdas", header: "Perdas", tone: "danger" as const },
];
const base = {
  caption: "Ganhos e perdas por semana",
  periodHeader: "Semana" as const,
  columns,
  rows,
};

describe("PeriodTable", () => {
  it("mostra acumulado 1, 3, 4 e total no rodapé", () => {
    render(
      <PeriodTable
        {...base}
        cumulative={{ key: "ganhos", header: "Acumulado" }}
      />,
    );
    const body = screen.getAllByRole("rowgroup")[1];
    const acc = within(body)
      .getAllByRole("row")
      .map((r) => within(r).getAllByRole("cell").at(-1)?.textContent);
    expect(acc).toEqual(["1", "3", "4"]);
    const foot = screen.getAllByRole("rowgroup")[2];
    expect(within(foot).getByText("Total")).toBeTruthy();
    expect(foot.textContent).toContain("4");
    expect(foot.textContent).toContain("3");
  });
  it("Enter/clique no botão chama onSelect e aria-pressed reflete a seleção", () => {
    const onSelect = vi.fn();
    render(
      <PeriodTable
        {...base}
        onSelect={onSelect}
        selected={{ row: "b", column: "ganhos" }}
      />,
    );
    const btns = screen.getAllByRole("button");
    const sel = btns.filter((b) => b.getAttribute("aria-pressed") === "true");
    expect(sel).toHaveLength(1);
    expect(sel[0].getAttribute("aria-label")).toContain("Semana de 08/09");
    fireEvent.click(btns[0]);
    expect(onSelect).toHaveBeenCalledWith("a", "ganhos");
  });
  it("zero não é botão e sem onSelect não há botões", () => {
    const { unmount } = render(<PeriodTable {...base} onSelect={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(5);
    unmount();
    render(<PeriodTable {...base} />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

describe("layout dos cards secundários", () => {
  it("HorizontalBars: rótulo em elemento próprio, sem break-words", () => {
    const { container } = render(
      <HorizontalBars
        ariaLabel="x"
        items={[{ key: "k", label: "Reunião de diagnóstico", value: 3 }]}
      />,
    );
    const label = screen.getByText("Reunião de diagnóstico");
    expect(label.className).toContain("break-normal");
    expect(label.className).toContain("[hyphens:manual]");
    expect(container.innerHTML).not.toContain("break-words");
    expect(label.nextElementSibling?.textContent).toBe("3");
  });
  it("IndicatorGrid usa grid-cols-2 sem prefixo de largura", () => {
    const { container } = render(
      <IndicatorGrid
        indicators={[
          {
            key: "ganhos",
            label: "Ganhos",
            value: 2,
            scope: "PERIODO",
          } as never,
        ]}
      />,
    );
    const ul = container.querySelector("ul")!;
    expect(ul.className.split(" ")).toContain("grid-cols-2");
    expect(ul.className).not.toContain("min-[420px]");
  });
});

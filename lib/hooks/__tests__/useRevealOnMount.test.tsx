import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { useRevealOnMount } from "@/lib/hooks/useRevealOnMount";

const original = Element.prototype.scrollIntoView;
const scrollIntoView = vi.fn();

beforeEach(() => {
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  Element.prototype.scrollIntoView = original;
});

interface ProbeProps {
  enabled: boolean;
  resetKey?: number;
  label?: string;
}

function Probe({ enabled, resetKey, label = "panel" }: Readonly<ProbeProps>) {
  const ref = useRevealOnMount<HTMLDivElement>(enabled, resetKey);
  return (
    <div ref={ref} data-testid="probe">
      {label}
    </div>
  );
}

describe("useRevealOnMount", () => {
  it("con true desplaza una sola vez hasta el elemento aunque se vuelva a dibujar", () => {
    const { rerender } = render(<Probe enabled resetKey={1} />);
    rerender(<Probe enabled resetKey={1} label="otro texto" />);
    rerender(<Probe enabled resetKey={1} label="otro más" />);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByTestId("probe"));
  });

  it("con false no desplaza", () => {
    const { rerender } = render(<Probe enabled={false} resetKey={1} />);
    rerender(<Probe enabled={false} resetKey={2} />);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it("desplaza una vez cuando pasa de false a true", () => {
    const { rerender } = render(<Probe enabled={false} />);
    rerender(<Probe enabled />);
    rerender(<Probe enabled label="otro texto" />);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("desplaza una vez más cuando cambia resetKey", () => {
    const { rerender } = render(<Probe enabled resetKey={1} />);
    rerender(<Probe enabled resetKey={2} />);
    rerender(<Probe enabled resetKey={2} label="otro texto" />);

    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });
});

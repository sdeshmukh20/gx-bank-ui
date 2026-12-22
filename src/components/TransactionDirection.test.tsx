import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TransactionDirection } from "./TransactionDirection";

afterEach(cleanup);
it.each([
  ["INCOMING", "Incoming", "incoming"],
  ["OUTGOING", "Outgoing", "outgoing"],
  ["SELF_TRANSFER", "Self-transfer", "self_transfer"],
])("renders %s with an accessible label and thin SVG", (direction, label, className) => {
  render(<TransactionDirection direction={direction} />);
  expect(screen.getByText(label)).toHaveClass(className);
  expect(screen.getByText(label).querySelector("svg")).toHaveAttribute("aria-hidden", "true");
});
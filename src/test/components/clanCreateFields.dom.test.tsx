/** @vitest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { expect, it, vi } from "vitest";

import { ClanBookGroup } from "@/components/ClanFormGroups";
import { ClanDisplayFields, DEFAULT_CLAN_FORM } from "@/components/ClanFormFields";
import { ConfirmDialogProvider } from "@/components/ConfirmDialog";
import { ToastProvider } from "@/components/Toast";
import { BOOK_TEMPLATES, fillTemplate } from "@/lib/bookTemplates";
import { EMPTY_BOOK_TEXTS } from "@/lib/queries/clan-book";

// Exercise the form's editor wiring without loading the vendor editor's CSS in Node.
vi.mock("@/components/markdown/MarkdownEditor", () => ({
  default: ({ value, onChange, textareaId, describedBy }: {
    value: string;
    onChange: (value: string) => void;
    textareaId: string;
    describedBy: string;
  }) => <textarea id={textareaId} aria-describedby={describedBy} value={value} onChange={(e) => onChange(e.target.value)} />,
}));

it("keeps radio groups and depth labels independent when forms coexist", () => {
  function Fields({ grouped }: { grouped?: boolean }) {
    const [value, setValue] = useState(DEFAULT_CLAN_FORM);
    return <ClanDisplayFields value={value} onChange={setValue} grouped={grouped} />;
  }
  render(<><Fields grouped /><Fields /></>);

  const [firstPublic] = screen.getAllByRole("radio", { name: "Công khai" });
  fireEvent.click(firstPublic);
  const [firstPrivate, secondPrivate] = screen.getAllByRole("radio", { name: "Riêng tư" });
  expect(firstPublic).toBeChecked();
  expect(firstPrivate).not.toBeChecked();
  expect(secondPrivate).toBeChecked();
  const [firstTree, secondTree] = screen.getAllByRole("checkbox", { name: "Cây gia phả & Danh bạ" });
  expect(firstTree).toBeEnabled();
  expect(secondTree).toBeDisabled();

  const [firstDepth, secondDepth] = screen.getAllByLabelText("Số đời hiển thị mặc định trên Cây gia phả");
  fireEvent.change(firstDepth, { target: { value: "3" } });
  expect(firstDepth).toHaveValue("3");
  expect(secondDepth).toHaveValue("8");
});

it.each([true, false])("selects templates and protects edited text (grouped=%s)", async (grouped) => {
  const client = new QueryClient();
  const clanName = "Họ Nguyễn";
  let submitted = false;
  function Book() {
    const [meta, setMeta] = useState(EMPTY_BOOK_TEXTS);
    return (
      <form onSubmit={(e) => { e.preventDefault(); submitted = true; }}>
        <ClanBookGroup meta={meta} onChange={setMeta} clanName={clanName} idPrefix="test" grouped={grouped} defaultOpen />
      </form>
    );
  }
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <ConfirmDialogProvider><Book /></ConfirmDialogProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );

  const preface = await screen.findByRole("textbox", { name: "Lời nói đầu" });
  expect(preface).toHaveAccessibleDescription(/Mục đích, lý do làm phả/);
  const picker = screen.getByRole("combobox", { name: "Chọn mẫu cho Lời nói đầu" });
  const noTemplate = "Không dùng mẫu";
  const [first, second] = BOOK_TEMPLATES;

  function choose(value: string, label: string) {
    if (grouped) {
      fireEvent.change(picker, { target: { value } });
    } else {
      fireEvent.click(picker);
      fireEvent.click(screen.getByRole("option", { name: label }));
    }
  }

  function expectSelection(value: string, label: string) {
    if (grouped) expect(picker).toHaveValue(value);
    else expect(picker).toHaveTextContent(label);
  }

  expectSelection("", noTemplate);
  if (!grouped) fireEvent.click(picker);
  const options = grouped ? within(picker) : within(screen.getByRole("listbox"));
  expect(options.getAllByRole("option")[0]).toHaveTextContent(noTemplate);
  if (!grouped) fireEvent.click(picker);
  expect(screen.queryByRole("button", { name: /^Dùng mẫu/ })).toBeNull();

  choose(first.id, `Mẫu: ${first.name}`);
  expect(preface).toHaveValue(fillTemplate(first, clanName).preface);
  choose(second.id, `Mẫu: ${second.name}`);
  const secondText = fillTemplate(second, clanName).preface;
  expect(preface).toHaveValue(secondText);
  expect(screen.queryByRole("dialog")).toBeNull();
  choose("", noTemplate);
  expect(preface).toHaveValue("");

  choose(second.id, `Mẫu: ${second.name}`);
  const edited = secondText + "\nNội dung bổ sung";
  fireEvent.change(preface, { target: { value: edited } });
  expectSelection("", noTemplate);
  choose(second.id, `Mẫu: ${second.name}`);
  fireEvent.click(await screen.findByRole("button", { name: "Huỷ" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Huỷ" })).toBeNull());
  expect(preface).toHaveValue(edited);
  expectSelection("", noTemplate);

  choose(second.id, `Mẫu: ${second.name}`);
  fireEvent.click(await screen.findByRole("button", { name: "Đồng ý" }));
  await waitFor(() => expect(preface).toHaveValue(secondText));
  expectSelection(second.id, `Mẫu: ${second.name}`);
  expect(screen.getByRole("textbox", { name: "Phả ký" })).toHaveValue("");
  expect(submitted).toBe(false);
});

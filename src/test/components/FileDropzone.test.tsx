// @vitest-environment jsdom
import { I18nProvider } from "@lingui/react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { FileDropzone } from "@/components/FileDropzone";
import { i18n } from "@/lib/i18n";

function setup(disabled = false) {
  const onFileSelect = vi.fn();

  function Picker() {
    const [file, setFile] = useState<File | null>(null);
    return (
      <FileDropzone
        extensions={[".csv", ".gpvn"]}
        file={file}
        disabled={disabled}
        onFileSelect={(selected) => {
          setFile(selected);
          onFileSelect(selected);
        }}
      />
    );
  }

  const { container } = render(
    <I18nProvider i18n={i18n}>
      <Picker />
    </I18nProvider>,
  );
  const button = screen.getByRole("button", { name: "Chọn file" });
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  const drop = (...files: File[]) =>
    fireEvent.drop(button, { dataTransfer: { files, types: ["Files"] } });
  return { button, input, drop, onFileSelect };
}

describe("FileDropzone", () => {
  it("mở hộp chọn từ nút và nhận lại cùng file sau khi chọn", () => {
    const { button, input, onFileSelect } = setup();
    const openPicker = vi.spyOn(input, "click");
    const file = new File(["id\n"], "gia-pha.csv", { type: "text/csv" });

    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAccessibleDescription(/\.csv, \.gpvn/);
    expect(input).toHaveAttribute("accept", ".csv,.gpvn");
    button.focus();
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(openPicker).toHaveBeenCalledOnce();

    fireEvent.change(input, { target: { files: [file] } });
    expect(input.value).toBe("");
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFileSelect.mock.calls).toEqual([[file], [file]]);
    expect(screen.getByRole("status")).toHaveTextContent(/gia-pha\.csv.*3.*\.CSV/);
  });

  it("nhận file kéo thả có đuôi viết hoa dù thiếu MIME", () => {
    const { drop, onFileSelect } = setup();
    const file = new File([new Uint8Array(1500)], "ho-so.GPVN");
    drop(file);
    expect(onFileSelect).toHaveBeenCalledWith(file);
    expect(screen.getByRole("status")).toHaveTextContent(/ho-so\.GPVN.*1,5.*\.GPVN/);
  });

  it("báo đuôi sai dù MIME trùng và giữ file đã chọn", () => {
    const { drop, input, onFileSelect } = setup();
    const valid = new File(["id"], "gia-pha.csv");
    const invalid = new File(["id"], "sai-duoi.txt", { type: "text/csv" });

    drop(valid);
    drop(invalid);
    expect(screen.getByRole("alert")).toHaveTextContent(/sai-duoi\.txt.*\.csv, \.gpvn/);
    expect(screen.getByRole("status")).toHaveTextContent(valid.name);
    expect(onFileSelect).toHaveBeenCalledOnce();

    fireEvent.change(input, { target: { files: [invalid] } });
    expect(onFileSelect).toHaveBeenCalledOnce();
    drop(valid);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("từ chối khi thả nhiều file cùng lúc", () => {
    const { drop, onFileSelect } = setup();
    drop(new File([], "a.csv"), new File([], "b.csv"));
    expect(screen.getByRole("alert")).toHaveTextContent("Mỗi lần chỉ chọn một file.");
    expect(onFileSelect).not.toHaveBeenCalled();
  });

  it("khóa cả chọn và kéo thả khi đang xử lý", () => {
    const { button, drop, input, onFileSelect } = setup(true);
    const file = new File([], "a.csv");
    expect(button).toBeDisabled();
    expect(input).toBeDisabled();
    drop(file);
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFileSelect).not.toHaveBeenCalled();
  });
});

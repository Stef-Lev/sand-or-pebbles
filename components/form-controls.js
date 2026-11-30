"use client";

import { Select, TextField } from "@radix-ui/themes";
import { PASSWORD_MAX_LENGTH } from "../lib/account-fields.mjs";

export function TextInput({ id, label, ...props }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <TextField.Root id={id} {...props} />
    </>
  );
}

export function PasswordInput(props) {
  return (
    <TextInput
      required
      {...props}
      type="password"
      maxLength={PASSWORD_MAX_LENGTH}
    />
  );
}

export function SelectInput({
  id,
  label,
  value,
  onChange,
  options,
  emptyLabel,
  name,
  disabled = false,
}) {
  const labelId = `${id}-label`;
  return (
    <>
      <label id={labelId} htmlFor={id}>
        {label}
      </label>
      <Select.Root
        name={name}
        size="3"
        disabled={disabled}
        value={value || "__empty__"}
        onValueChange={(selected) =>
          onChange(selected === "__empty__" ? "" : selected)
        }
      >
        <Select.Trigger
          id={id}
          aria-labelledby={labelId}
          className="catalog-select-trigger"
        />
        <Select.Content>
          <Select.Item value="__empty__">{emptyLabel}</Select.Item>
          {options.map((option) => (
            <Select.Item key={option.value} value={option.value}>
              {option.label}
            </Select.Item>
          ))}
        </Select.Content>
      </Select.Root>
    </>
  );
}

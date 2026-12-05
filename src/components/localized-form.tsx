"use client";

import type { ComponentProps } from "react";

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function LocalizedForm({ requiredMessage, emailMessage, ...props }: ComponentProps<"form"> & {
  requiredMessage: string;
  emailMessage?: string;
}) {
  return <form {...props} onInvalidCapture={event => {
    const field = event.target as Field;
    if (field.validity.valueMissing) field.setCustomValidity(requiredMessage);
    else if (field.validity.typeMismatch && emailMessage) field.setCustomValidity(emailMessage);
  }} onInputCapture={event => {
    const field = event.target as Field;
    field.setCustomValidity("");
  }} />;
}

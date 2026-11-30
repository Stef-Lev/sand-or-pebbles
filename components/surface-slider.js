"use client";

import * as Slider from "@radix-ui/react-slider";
import { Flex, Text } from "@radix-ui/themes";
import { useLocale, useTranslations } from "next-intl";
import { getSurface } from "../lib/beach-data.mjs";

export default function SurfaceSlider({
  value,
  onChange,
  disabled,
  name,
  describedBy,
}) {
  const locale = useLocale();
  const t = useTranslations();
  const surface = getSurface(value, locale);
  if (!surface) return null;

  return (
    <div className="surface-control">
      <img className="surface-image" src={surface.url} alt="" />
      <Text as="p" role="status">
        {t("common.scaleOption", {
          score: value,
          max: 6,
          label: surface.label,
        })}
      </Text>
      <Slider.Root
        className="surface-slider"
        name={name}
        min={1}
        max={6}
        step={1}
        value={[value]}
        onValueChange={([selected]) => onChange(selected)}
        disabled={disabled}
      >
        <Slider.Track className="surface-track">
          <Slider.Range className="surface-range" />
        </Slider.Track>
        <Slider.Thumb
          className="surface-thumb"
          aria-label={t("beaches.surfaceSlider")}
          aria-valuetext={surface.label}
          aria-describedby={describedBy}
        />
      </Slider.Root>
      <Flex justify="between" mt="2">
        <Text size="2">{t("beaches.powder")}</Text>
        <Text size="2">{t("beaches.cobbles")}</Text>
      </Flex>
    </div>
  );
}

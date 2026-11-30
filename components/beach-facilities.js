"use client";

import { useTranslations } from "next-intl";
import { FACILITIES } from "../lib/catalog.mjs";

export function BeachFacilities({ facilities = [] }) {
  const t = useTranslations("catalog");
  const recorded = facilities.filter((facility) =>
    FACILITIES.includes(facility),
  );
  if (!recorded.length) return null;
  return (
    <ul className="facility-tags" aria-label={t("facilitiesLabel")}>
      {recorded.map((facility) => (
        <li key={facility}>{t(`facilities.${facility}`)}</li>
      ))}
    </ul>
  );
}

export function FacilityPicker({
  value = [],
  onChange,
  disabled = false,
  filter = false,
}) {
  const t = useTranslations("catalog");
  return (
    <fieldset className="facility-picker" disabled={disabled}>
      <legend>{t(filter ? "facilityFilter" : "facilitiesLabel")}</legend>
      <div className="facility-options">
        {FACILITIES.map((facility) => (
          <label key={facility}>
            <input
              type="checkbox"
              checked={value.includes(facility)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...value, facility]
                    : value.filter((item) => item !== facility),
                )
              }
            />
            {t(`facilities.${facility}`)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default BeachFacilities;

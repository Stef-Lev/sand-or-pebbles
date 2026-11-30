"use client";

import { config } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

config.autoAddCss = false;

export default function Icon({ icon }) {
  return <FontAwesomeIcon icon={icon} aria-hidden="true" focusable="false" />;
}

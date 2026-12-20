import { brandIcons } from "@/components/BrandIcons";
import { social } from "@/lib/social";

import styles from "./SocialLinks.module.css";

/** The profiles, one to a row: the brand's mark in its ring, then its name. */
export default function SocialLinks() {
  return (
    <ul className={styles.list}>
      {social.map((item) => {
        const icon = brandIcons[item.key];
        return (
          <li key={item.key}>
            <a className={styles.link} href={item.href} target="_blank" rel="noopener noreferrer">
              <span className={styles.ring} aria-hidden="true">
                <svg className={styles.icon} viewBox={icon.viewBox} fill="currentColor" focusable="false">
                  {icon.art}
                </svg>
              </span>
              <span className={styles.name}>{item.label}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

import FollowOverlay from "@/components/FollowOverlay";
import { site } from "@/lib/site";

import styles from "./Footer.module.css";

/** "Follow @yiddiweller" and the copyright; the profiles open behind the first. */
export default function Footer() {
  return (
    <footer className={`page ${styles.footer}`}>
      <FollowOverlay />
      <small className={styles.line}>© {site.name}</small>
    </footer>
  );
}

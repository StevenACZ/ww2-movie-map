import { ADS_ON } from "~~/shared/ads";

const GLOBE = /^\/(es\/?)?$/;
const bare = (path: string) => path.replace(/\/$/, "");

/**
 * The globe and its scenes run in a document the ad tag never entered:
 * a page that loaded it hands over with a full navigation.
 */
export default defineNuxtPlugin(() => {
  if (!ADS_ON) return;
  const router = useRouter();
  router.beforeEach((to) => {
    if (!adTagRequested() || !GLOBE.test(to.path)) return;
    // On back and forward the address has already changed.
    if (bare(location.pathname) === bare(to.path)) location.reload();
    else location.assign(router.resolve(to).href);
    return new Promise<boolean>(() => {});
  });
});

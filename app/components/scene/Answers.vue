<template>
  <section class="answers container" aria-labelledby="answers-title">
    <header class="answers__head">
      <h2 id="answers-title" class="answers__title">
        {{ t("scenes.answers") }}
      </h2>
      <p v-if="updated" class="answers__updated">
        <time :datetime="updated">{{
          t("common.updated", { date: formatDate(updated, locale) })
        }}</time>
      </p>
    </header>
    <div ref="list" class="answers__list">
      <details v-for="item in answers" :key="item.id" class="answer" open>
        <summary class="answer__q">
          <h3>{{ item.q }}</h3>
          <Icon name="chevron-down" />
        </summary>
        <p class="answer__a">{{ item.a }}</p>
        <ul class="answer__links">
          <li v-for="link in item.links" :key="link.path">
            <NuxtLinkLocale :to="link.path">{{ link.label }}</NuxtLinkLocale>
          </li>
        </ul>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { Answer } from "~~/types/scenes";

defineProps<{ answers: Answer[]; updated: string }>();

const { t, locale } = useI18n();
const list = ref<HTMLElement>();

onMounted(() => {
  if (!window.matchMedia("(max-width: 899px)").matches) return;
  for (const item of [...(list.value?.children ?? [])].slice(1))
    item.removeAttribute("open");
});
</script>

<style lang="scss" scoped>
.answers {
  padding-block: clamp(48px, 7vw, 96px) 0;
}

.answers__head {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px 24px;
  margin-bottom: clamp(12px, 2vw, 28px);
}

.answers__title {
  font-size: clamp(2rem, 5vw, 3.4rem);
  text-transform: uppercase;
  color: var(--paper);
}

.answers__updated {
  font-size: 0.86rem;
  color: var(--muted);
}

.answers__list {
  display: grid;

  @include up($bp-md) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: clamp(32px, 5vw, 72px);
    align-items: start;
  }
}

.answer {
  border-bottom: 1px solid var(--line);

  @include up($bp-md) {
    border-bottom: 0;
  }
}

.answer__q {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 56px;
  padding-block: 12px;
  cursor: pointer;
  list-style: none;

  &::-webkit-details-marker {
    display: none;
  }

  h3 {
    font-size: clamp(1.3rem, 2vw, 1.6rem);
    line-height: 1.2;
    text-wrap: balance;
    color: var(--gold-2);
  }

  svg {
    flex: none;
    width: 18px;
    height: 18px;
    color: var(--muted);
    transition: transform 0.25s $ease-out;
  }

  [open] > & svg {
    transform: rotate(180deg);
  }
}

.answer__a {
  max-width: 62ch;
  line-height: 1.65;
  color: var(--text);
}

.answer__links {
  display: flex;
  flex-wrap: wrap;
  gap: 0 22px;
  margin-bottom: 18px;
  list-style: none;

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-weight: 600;
    color: var(--gold);

    &:hover {
      color: var(--gold-2);
      text-decoration: underline;
      text-underline-offset: 4px;
    }
  }
}
</style>

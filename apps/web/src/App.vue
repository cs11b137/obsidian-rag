<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { Source } from "@obsidian-rag/shared";
import { chat, getConfig, runIndex, saveConfig } from "./api";

const vaultPath = ref("");
const configStatus = ref<string>("");
const indexStatus = ref<string>("");
const question = ref("");
const answer = ref("");
const sources = ref<Source[]>([]);
const busy = ref(false);

const canAsk = computed(() => question.value.trim().length > 0 && !busy.value);

onMounted(async () => {
  try {
    const cfg = await getConfig();
    vaultPath.value = cfg.vaultPath || "";
  } catch {
    // ignore
  }
});

async function onSaveConfig() {
  configStatus.value = "";
  const p = vaultPath.value.trim();
  if (!p) {
    configStatus.value = "请输入 vaultPath（本地文件夹路径）";
    return;
  }
  busy.value = true;
  try {
    await saveConfig({ vaultPath: p });
    configStatus.value = "已保存";
  } catch (e) {
    configStatus.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function onIndex() {
  indexStatus.value = "";
  answer.value = "";
  sources.value = [];
  busy.value = true;
  try {
    const res = await runIndex();
    indexStatus.value = `完成：indexedFiles=${res.indexedFiles}, indexedChunks=${res.indexedChunks}, skippedFiles=${res.skippedFiles}, durationMs=${res.durationMs}`;
  } catch (e) {
    indexStatus.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function onAsk() {
  answer.value = "";
  sources.value = [];
  busy.value = true;
  try {
    const res = await chat({ question: question.value.trim(), topK: 8 });
    answer.value = res.answer;
    sources.value = res.sources ?? [];
  } catch (e) {
    answer.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}

async function copy(text: string) {
  await navigator.clipboard.writeText(text);
}

function wikiLink(s: Source) {
  return `[[${s.filePath}#${s.heading}]]`;
}

function obsidianOpenLink(s: Source) {
  const vp = vaultPath.value.trim();
  if (!vp) return "";
  const abs = vp.replace(/\\/+$/, "") + "/" + s.filePath;
  return `obsidian://open?path=${encodeURIComponent(abs)}`;
}
</script>

<template>
  <div class="mx-auto max-w-4xl p-6 space-y-6">
    <header class="space-y-2">
      <h1 class="text-2xl font-semibold">Obsidian RAG（本地可跑）</h1>
      <p class="text-slate-600 text-sm">
        先配置 vaultPath，然后索引，再提问。未配置 OPENAI_API_KEY 也可使用“无 LLM 模式”。
      </p>
    </header>

    <section class="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
      <div class="flex items-end gap-3">
        <label class="flex-1 space-y-1">
          <div class="text-sm font-medium">Vault Path</div>
          <input
            v-model="vaultPath"
            type="text"
            placeholder="/path/to/your/ObsidianVault"
            class="w-full rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-400"
          />
        </label>
        <button
          class="rounded-lg bg-slate-900 text-white px-4 py-2 disabled:opacity-50"
          :disabled="busy"
          @click="onSaveConfig"
        >
          保存
        </button>
      </div>
      <div v-if="configStatus" class="text-sm text-slate-700">
        {{ configStatus }}
      </div>
    </section>

    <section class="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
      <div class="flex items-center gap-3">
        <button
          class="rounded-lg bg-indigo-600 text-white px-4 py-2 disabled:opacity-50"
          :disabled="busy"
          @click="onIndex"
        >
          开始索引
        </button>
        <div class="text-sm text-slate-700">
          {{ busy ? "处理中…" : indexStatus }}
        </div>
      </div>
    </section>

    <section class="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
      <div class="text-sm font-medium">提问</div>
      <div class="flex gap-3">
        <input
          v-model="question"
          type="text"
          placeholder="例如：我的知识库里关于 RAG 的注意事项有哪些？"
          class="flex-1 rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-slate-400"
          @keydown.enter="canAsk && onAsk()"
        />
        <button
          class="rounded-lg bg-emerald-600 text-white px-4 py-2 disabled:opacity-50"
          :disabled="!canAsk"
          @click="onAsk"
        >
          发送
        </button>
      </div>
    </section>

    <section class="rounded-xl bg-white border border-slate-200 p-4 space-y-4">
      <div class="text-sm font-medium">回答</div>
      <pre
        class="whitespace-pre-wrap break-words rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm min-h-24"
      >{{ answer || "（暂无）" }}</pre>

      <div class="flex items-center justify-between">
        <div class="text-sm font-medium">Sources</div>
        <div class="text-xs text-slate-500">点击复制 [[path#heading]] 或 obsidian:// 链接</div>
      </div>

      <div v-if="sources.length === 0" class="text-sm text-slate-600">
        （暂无引用）
      </div>
      <ul v-else class="space-y-3">
        <li
          v-for="(s, idx) in sources"
          :key="idx"
          class="rounded-lg border border-slate-200 p-3"
        >
          <div class="flex flex-wrap items-center gap-2">
            <div class="text-xs text-slate-600">
              score={{ s.score.toFixed(4) }}
            </div>
            <div class="text-sm font-medium">
              {{ s.heading }}
            </div>
            <div class="text-xs text-slate-500 break-all">
              {{ s.filePath }}#{{ s.anchor }}
            </div>
          </div>
          <div class="mt-2 text-sm text-slate-700">
            {{ s.snippet }}
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            <button
              class="text-xs rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-50"
              @click="copy(wikiLink(s))"
            >
              复制 [[path#heading]]
            </button>
            <button
              class="text-xs rounded-md border border-slate-300 px-2 py-1 hover:bg-slate-50 disabled:opacity-50"
              :disabled="!obsidianOpenLink(s)"
              @click="copy(obsidianOpenLink(s))"
            >
              复制 obsidian://open
            </button>
          </div>
        </li>
      </ul>
    </section>

    <footer class="text-xs text-slate-500">
      提示：如果你只是想快速体验，可将 vaultPath 设置为
      <code class="px-1 py-0.5 bg-slate-100 rounded">examples/vault</code>
      的绝对路径，然后点击开始索引。
    </footer>
  </div>
</template>


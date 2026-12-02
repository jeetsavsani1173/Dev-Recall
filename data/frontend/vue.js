/* Dev Recall — Vue.js interview cheat sheet.
   Sources consulted: vuejs.org guide and API reference (Vue 3.5), blog.vuejs.org (3.4 / 3.5 release
   posts), pinia.vuejs.org, router.vuejs.org, nuxt.com docs and Nuxt 4 release post, v3-migration.vuejs.org,
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh). Written in our own words. Every
   snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "vue",
  module: "frontend",
  title: "Vue.js",
  sub: "Vue 3 reactivity, Composition API, components, Pinia, Router and Nuxt",
  lang: "js",
  intro: "Vue interviews focus on **Vue 3**: how the Proxy-based reactivity works, `ref` vs `reactive`, `computed` vs `watch`, the `<script setup>` macros, and how components talk to each other. Senior rounds add the update queue (`nextTick`), compiler optimisations, performance, Pinia, Vue Router, Nuxt SSR and how Vue compares with Vue 2 and React. Read the 15-minute revision first, then use **Quiz** mode and answer out loud. Template snippets are illustrative; the plain-JS reactivity demos are runnable.",
  quick: [
    "Vue is a **progressive** framework: declarative templates + a fine-grained **reactivity system**. An SFC (`.vue`) holds `<template>`, `<script>` and `<style scoped>` in one file.",
    "**Options API** groups code by option type (`data`, `methods`, `computed`). **Composition API** groups code by feature inside `setup()`. Both are built on the same reactivity core.",
    "`<script setup>` is compile-time sugar for `setup()`: top-level bindings are usable in the template. Macros like `defineProps`, `defineEmits`, `defineModel` and `defineExpose` need no import.",
    "`ref()` holds any value behind `.value` and is **auto-unwrapped** at the top level of templates. `reactive()` returns a deep **Proxy** for objects only; replacing or destructuring it loses reactivity.",
    "Vue 3 reactivity uses **Proxy** `get` to **track** and `set` to **trigger**. Deps are stored as `WeakMap<target, Map<key, Dep>>`. Vue 2 used `Object.defineProperty`, so it could not detect new keys or array index writes.",
    "`toRefs(state)` turns each property into a linked ref so you can destructure safely. `shallowRef` only tracks `.value` replacement; use it for big immutable data.",
    "`computed` is **lazy and cached** and should be pure. `watch` runs side effects on explicit sources (old and new values, lazy by default). `watchEffect` runs immediately and auto-tracks what it reads.",
    "`v-if` adds or removes elements (cheap when false, costly to toggle). `v-show` only toggles `display` (cheap to toggle). In Vue 3 `v-if` has **higher** priority than `v-for` on the same element.",
    "Always give `v-for` a stable, unique `:key` (an id, not the index) so the diff can reuse and move the right DOM nodes and keep component state.",
    "`v-model` on a component = `modelValue` prop + `update:modelValue` event. Since 3.4 `defineModel()` gives you a writable ref for it. Named models: `v-model:title`.",
    "Data flow: **props down, events up**. Props are read-only. Use `provide/inject` for deep trees, slots (incl. **scoped slots**) to pass template content, and Pinia for shared app state.",
    "DOM updates are **batched** in an async queue and flushed in a microtask. Use `await nextTick()` to read the DOM after a state change.",
    "Lifecycle (Composition): `onBeforeMount → onMounted → onBeforeUpdate → onUpdated → onBeforeUnmount → onUnmounted`. `setup()` replaces `beforeCreate/created`. Vue 3 renamed `destroyed` to `unmounted`.",
    "**Composables** (`useX()`) reuse stateful logic. They replace mixins, which had unclear sources and name clashes.",
    "Compiler hints make Vue's virtual DOM fast: **static hoisting**, **patch flags** and **block trees** let the diff skip static content.",
    "`<Teleport>` renders elsewhere in the DOM (modals). `<KeepAlive>` caches component instances. `<Suspense>` waits for async setup (still experimental). **Pinia** is the official store; Vuex is in maintenance mode."
  ],
  groups: [
    {
      g: "Foundations & templates",
      items: [
        {
          id: "overview-sfc", t: "What Vue is & Single-File Components", level: "basic",
          tldr: "Vue is a progressive, component-based UI framework whose templates compile to render functions driven by reactive state.",
          points: [
            "**Progressive**: you can drop Vue into one page via a script tag, or build a full SPA/SSR app with Vite, Vue Router, Pinia and Nuxt.",
            "**Declarative rendering**: the template describes the UI as a function of state. When reactive state changes, Vue re-renders only the affected components.",
            "A **Single-File Component** (`.vue`) puts `<template>`, `<script>` / `<script setup>` and `<style>` in one file. Build tools (Vite + `@vitejs/plugin-vue`) compile it to a JS module.",
            "`<style scoped>` adds a unique data attribute (like `data-v-7ba5bd90`) to elements and rewrites selectors, so styles do not leak to other components. Use `:deep()` to target child internals.",
            "Apps start with `createApp(App).use(router).use(pinia).mount('#app')`. In Vue 3 each app instance has its own config, unlike Vue 2's global `Vue.use`."
          ],
          table: {
            title: "SFC blocks",
            head: ["Block", "Purpose", "Notes"],
            rows: [
              ["`<template>`", "Markup with directives", "Compiled to a render function at build time"],
              ["`<script setup>`", "Component logic (Composition API)", "Runs once per instance; top-level bindings exposed to template"],
              ["`<script>`", "Normal module / Options API", "Can sit next to `<script setup>` for `export` or extra options"],
              ["`<style scoped>`", "Component-local CSS", "Also `module` for CSS Modules and `v-bind()` in CSS"]
            ]
          },
          code: {
            title: "Counter.vue",
            lang: "html",
            src: `<script setup>
import { ref, computed } from 'vue'

const count = ref(0)
const double = computed(() => count.value * 2)
const inc = () => count.value++
</script>

<template>
  <button @click="inc">Clicked {{ count }} times (x2 = {{ double }})</button>
</template>

<style scoped>
button { color: v-bind('count > 5 ? "red" : "inherit"'); }
</style>`
          },
          tips: [
            "Templates are compiled ahead of time in a Vite build. In-browser template compilation needs the full build (`vue.esm-browser.js`), which is larger.",
            "Scoped styles still apply to the **root element** of a child component, because the parent's attribute lands on it."
          ],
          qa: [
            ["What is Vue and why is it called progressive?", "Vue is a JavaScript framework for building UIs with **declarative templates and a reactive state system**. It is **progressive** because you can adopt it step by step: enhance static HTML with a script tag, then grow into an SPA with Router and Pinia, or a full-stack SSR app with Nuxt."],
            ["What is a Single-File Component?", "A `.vue` file that keeps a component's **template, logic and styles together**. The build tool compiles the template to a render function, extracts and scopes the CSS, and outputs a normal JS module. It gives syntax highlighting, scoped CSS and compile-time optimisations."],
            ["How does `<style scoped>` work?", "The compiler adds a unique attribute such as `data-v-xxxx` to every element in the component's template and rewrites each selector to `.btn[data-v-xxxx]`. So the CSS only matches this component's elements, plus the root of child components. Use `:deep(.inner)` to reach inside a child."]
          ]
        },
        {
          id: "options-vs-composition", t: "Options API vs Composition API", level: "basic",
          tldr: "Two ways to write the same component: by option type (Options) or by feature (Composition). Composition is the modern default for larger apps.",
          points: [
            "**Options API**: `data`, `props`, `computed`, `methods`, `watch` and lifecycle options on an object. Inside them you use `this`.",
            "**Composition API**: import `ref`, `computed`, `watch`, `onMounted` and call them inside `setup()` or `<script setup>`. No `this`.",
            "Composition lets you **group code by logical concern** and move it into **composables**. That fixes the scattering problem of big Options components.",
            "Composition has better **TypeScript inference** (plain variables and functions) and minifies better (no `this.` property names).",
            "The Options API is fully supported and is itself implemented on top of the Composition API. You can mix them, e.g. `setup()` inside an Options component."
          ],
          table: {
            head: ["", "Options API", "Composition API"],
            rows: [
              ["Organisation", "By option type", "By feature / concern"],
              ["State", "`data()` returns object", "`ref()` / `reactive()`"],
              ["Access", "`this.count`", "`count.value` (script), `count` (template)"],
              ["Logic reuse", "Mixins (clashes, unclear source)", "Composables (explicit inputs and outputs)"],
              ["TypeScript", "Works, weaker inference", "Strong, natural inference"],
              ["Learning curve", "Easier for beginners", "Needs a grasp of reactivity"]
            ]
          },
          code: [
            {
              title: "Options API",
              lang: "html",
              src: `<script>
export default {
  props: { start: Number },
  data() { return { count: this.start ?? 0 } },
  computed: { double() { return this.count * 2 } },
  methods: { inc() { this.count++ } },
  mounted() { console.log('mounted with', this.count) }
}
</script>`
            },
            {
              title: "Same component with Composition API",
              lang: "html",
              src: `<script setup>
import { ref, computed, onMounted } from 'vue'

const props = defineProps({ start: Number })
const count = ref(props.start ?? 0)
const double = computed(() => count.value * 2)
function inc() { count.value++ }
onMounted(() => console.log('mounted with', count.value))
</script>`
            }
          ],
          tips: [
            "Do not say the Options API is deprecated. It is not; Vue recommends Composition plus SFCs for full applications, Options for simpler cases or teams who prefer it.",
            "In Options API, never use an arrow function for a method or `data`, because arrow functions do not get the component `this`."
          ],
          qa: [
            ["Options API vs Composition API: when would you choose each?", "The **Options API** is easy to read for small components and for developers coming from Vue 2. The **Composition API** wins for large components and shared logic: you group code by feature, extract composables, and get better TypeScript support.\nFor a new medium or large app I would use Composition with `<script setup>`, and keep Options only where a team already uses it."],
            ["What problem does the Composition API solve that mixins could not?", "Mixins merge properties into `this`, so you cannot see **where a property comes from**, two mixins can **clash on names**, and they cannot be parameterised well. Composables are plain functions: inputs are arguments, outputs are explicit return values, and you can rename on destructure."],
            ["Can you use both APIs in one component?", "Yes. An Options component can have a `setup()` option, and whatever it returns is available on `this` and in the template. In practice you pick one style per component for readability."]
          ]
        },
        {
          id: "script-setup", t: "<script setup> & compiler macros", level: "mid",
          tldr: "`<script setup>` is compile-time sugar for `setup()`; macros like `defineProps` and `defineEmits` are compiled away and need no import.",
          points: [
            "Code in `<script setup>` runs **once per component instance**. Top-level variables, functions and imports (including components) are available in the template.",
            "`defineProps` / `defineEmits` declare props and events, with runtime objects or TypeScript types (`defineProps<{ id: number }>()`).",
            "Since **3.5**, destructured props are reactive: `const { size = 'md' } = defineProps(...)`. Wrap them in a getter to watch them: `watch(() => size, ...)`.",
            "`defineModel()` (stable in 3.4) declares a `v-model` prop + update event. `defineExpose({ focus })` makes members visible to a parent template ref; by default the component is **closed**.",
            "`defineOptions({ name, inheritAttrs: false })` (3.3+) sets component options. `defineSlots` types slots. `useSlots()` / `useAttrs()` give slots and attrs at runtime.",
            "It is compiled into a `setup()` whose render function is inlined in the same scope, so templates access bindings directly without a proxy. This is faster than a normal `setup()` return object."
          ],
          code: {
            lang: "html",
            src: `<script setup lang="ts">
import { useTemplateRef } from 'vue'
import BaseIcon from './BaseIcon.vue'        // imported components are usable directly

const { label, size = 'md' } = defineProps<{ label: string; size?: 'sm' | 'md' }>()
const emit = defineEmits<{ select: [id: number] }>()
defineOptions({ inheritAttrs: false })

const btn = useTemplateRef<HTMLButtonElement>('btn')   // 3.5+
defineExpose({ focus: () => btn.value?.focus() })
</script>

<template>
  <button ref="btn" :class="size" v-bind="$attrs" @click="emit('select', 1)">
    <BaseIcon /> {{ label }}
  </button>
</template>`
          },
          tips: [
            "Macros are only valid at the top level of `<script setup>`. Their arguments cannot reference local variables because they are hoisted out of `setup()`.",
            "A parent `ref` to a `<script setup>` child gets an empty object unless the child calls `defineExpose`."
          ],
          qa: [
            ["What does `<script setup>` compile to?", "A normal component with a **`setup()` function**. Top-level bindings become locals the inlined render function closes over, props and emits become component options, and macros like `defineProps` disappear. You get less boilerplate, better TS inference and slightly faster rendering."],
            ["Why don't you import `defineProps`?", "It is a **compiler macro**, not a runtime function. The SFC compiler finds the call, turns it into the `props` option, and removes it. That is also why it must be at top level and cannot use local variables."],
            ["How do you call a child component's method from a parent with `<script setup>`?", "Put a template ref on the child (`useTemplateRef('child')` or a matching `ref`), and in the child call **`defineExpose({ method })`**. `<script setup>` components are closed by default, so nothing is visible without it.\nPrefer props and events where possible; exposing methods is for imperative things like `focus()` or `reset()`."]
          ]
        },
        {
          id: "template-directives", t: "Template syntax & directives (v-bind, v-on, v-if, v-show, v-for)", level: "basic",
          tldr: "Templates use `{{ }}` for text and `v-` directives for attributes, events, conditions and lists; each expression is a single JS expression.",
          points: [
            "`{{ expr }}` interpolates escaped text. `v-html` sets raw HTML and is an **XSS risk** with user content.",
            "`v-bind:attr` / `:attr` binds attributes and props. `:class` and `:style` accept strings, objects and arrays. Since 3.4, `:id` alone means `:id=\"id\"`. `v-bind=\"obj\"` spreads many attributes.",
            "`v-on:event` / `@event` listens to events. Modifiers: `.prevent`, `.stop`, `.once`, `.self`, `.capture`, `.passive`, and key modifiers like `@keyup.enter`.",
            "`v-if` / `v-else-if` / `v-else` **create and destroy** elements and components. `v-show` keeps the element and toggles `display: none`.",
            "`v-for=\"(item, i) in items\" :key=\"item.id\"` renders lists. Keys let the diff match old and new nodes. Index keys break when items are inserted, removed or reordered.",
            "In Vue 3, `v-if` has **higher priority** than `v-for` on the same element (the reverse of Vue 2). Filter with a computed or wrap in `<template v-for>` instead of combining them.",
            "Dynamic arguments: `:[attrName]=\"value\"` and `@[eventName]=\"handler\"`. Custom directives (`v-focus`) are for low-level DOM access."
          ],
          table: {
            title: "v-if vs v-show",
            head: ["", "v-if", "v-show"],
            rows: [
              ["When false", "Element not in DOM", "Element in DOM, `display: none`"],
              ["Initial cost", "Low if false (lazy)", "Always renders"],
              ["Toggle cost", "High (mount / unmount)", "Low (CSS only)"],
              ["Child state & lifecycle", "Destroyed and recreated", "Kept alive"],
              ["Works with `<template>` / `v-else`", "Yes", "No"],
              ["Use when", "Rarely changes, or heavy subtree", "Toggles often (tabs, dropdowns)"]
            ]
          },
          code: {
            lang: "html",
            src: `<template>
  <p :class="{ active: isActive, 'text-danger': hasError }" :style="{ fontSize: size + 'px' }">
    {{ message.toUpperCase() }}
  </p>

  <form @submit.prevent="save">
    <input @keyup.enter="save" />
  </form>

  <Spinner v-if="loading" />
  <ErrorBox v-else-if="error" :error />          <!-- 3.4 same-name shorthand -->
  <Dropdown v-show="open" />

  <!-- filter first with a computed, not v-if on the same element -->
  <ul>
    <li v-for="todo in visibleTodos" :key="todo.id">{{ todo.text }}</li>
  </ul>
</template>`
          },
          tips: [
            "Do not use the array index as key for lists with stateful children (inputs, components). After a delete, the state sticks to the wrong row.",
            "`:key` can also force a re-mount: change the key on a component to reset its state completely."
          ],
          qa: [
            ["Difference between `v-if` and `v-show`?", "**`v-if`** really adds or removes the element; children are mounted and unmounted and lose state. It is lazy, so nothing renders while false. **`v-show`** always renders and only toggles `display`.\nUse `v-show` for things that toggle often, and `v-if` for things that rarely change or are expensive to render."],
            ["Why is `key` important in `v-for`?", "The **key** gives each node an identity. During patching Vue matches old and new children by key, so it can move, reuse or remove the right elements and keep their state. Without keys (or with index keys) Vue patches in place by position, which can show the wrong input value or component state after reorders."],
            ["Can you use `v-if` and `v-for` on the same element?", "It is discouraged. In Vue 3, `v-if` runs **first**, so it cannot see the loop variable and throws an error if it uses it. In Vue 2 the order was reversed and it ran on every item. Use a **computed** filtered list, or put `v-for` on a wrapping `<template>`."],
            ["Why is `v-html` dangerous?", "It inserts raw HTML with no escaping, so user-controlled content can run scripts (**XSS**). Only use it with trusted or sanitised HTML (e.g. DOMPurify). Also, scoped styles do not apply to content inside `v-html`."]
          ]
        },
        {
          id: "v-model", t: "v-model & defineModel", level: "mid",
          tldr: "`v-model` is two-way binding sugar: on inputs it is `value` + `input`, on components it is `modelValue` + `update:modelValue`.",
          points: [
            "On native elements it picks the right pair: `value` + `input` for text, `checked` + `change` for checkboxes and radios, `value` + `change` for selects.",
            "Modifiers: `.lazy` (sync on `change`), `.number` (cast to number), `.trim` (trim whitespace).",
            "On components (Vue 3): `v-model=\"x\"` expands to `:modelValue=\"x\" @update:modelValue=\"v => x = v\"`. Vue 2 used `value` + `input` and the `.sync` modifier.",
            "**Named and multiple models**: `v-model:first=\"a\" v-model:last=\"b\"`. Each maps to a `first` prop and `update:first` event.",
            "`defineModel()` (stable since 3.4) returns a ref that reads the prop and **emits the update when you assign it**. It accepts prop options like `{ required: true, default: 0 }`.",
            "Custom modifiers: `const [model, modifiers] = defineModel({ set(v) { ... } })` lets the child react to `v-model.capitalize`."
          ],
          code: [
            {
              title: "Child: CustomInput.vue (3.4+)",
              lang: "html",
              src: `<script setup>
const model = defineModel({ type: String, default: '' })
const title = defineModel('title')            // for v-model:title
</script>

<template>
  <input v-model="model" />
  <input v-model="title" placeholder="title" />
</template>`
            },
            {
              title: "Parent and what the compiler generates",
              lang: "html",
              src: `<CustomInput v-model="search" v-model:title="pageTitle" />

<!-- roughly expands to -->
<CustomInput
  :modelValue="search" @update:modelValue="v => (search = v)"
  :title="pageTitle"   @update:title="v => (pageTitle = v)" />`
            }
          ],
          tips: [
            "Never mutate the prop itself in the child (`props.modelValue = x`). Emit the update, or assign to the `defineModel` ref, which emits for you.",
            "If `defineModel` has a `default` and the parent passes `undefined`, parent and child values can drift apart. Give the parent an initial value."
          ],
          qa: [
            ["How does `v-model` work on a custom component in Vue 3?", "It is sugar for a **prop plus an event**: `modelValue` and `update:modelValue` by default, or `title` and `update:title` for `v-model:title`. The child shows the prop and emits the event with the new value; the parent's handler assigns it.\nSince 3.4 the child can just write `const model = defineModel()` and assign `model.value`."],
            ["How is Vue 3's `v-model` different from Vue 2's?", "Vue 2 used the `value` prop and `input` event (changeable with the `model` option) and needed `.sync` for extra two-way props. Vue 3 uses **`modelValue` / `update:modelValue`**, removed `.sync`, and allows **multiple named `v-model`s** on one component."],
            ["Is `v-model` real two-way binding?", "It looks like it, but underneath it is still **one-way data flow**: data goes down as a prop and changes come up as an event. The parent owns the state. That keeps the source of truth clear and debuggable."]
          ]
        }
      ]
    },
    {
      g: "Reactivity",
      items: [
        {
          id: "ref-reactive", t: "ref vs reactive, unwrapping & toRefs", level: "basic",
          tldr: "`ref` wraps any value in an object with `.value`; `reactive` makes an object deeply reactive via Proxy. Most teams default to `ref`.",
          points: [
            "`ref(x)` returns `{ value }` with a getter that tracks and a setter that triggers. Objects inside a ref are made deeply reactive with `reactive()`.",
            "`reactive(obj)` returns a **Proxy** of the original. It only works on objects, arrays, Map and Set, not on primitives. The proxy is not equal to the original object.",
            "`reactive` loses reactivity when you **replace the whole object** (`state = reactive({...})`) or **destructure** it into plain variables. A ref can always be reassigned via `.value`.",
            "**Unwrapping**: top-level refs are auto-unwrapped in templates, and refs stored as properties of a `reactive` object are unwrapped on access. Refs inside reactive **arrays, Map or Set are not** unwrapped.",
            "`toRefs(state)` converts each property into a ref that stays linked to the source, so `const { x, y } = toRefs(state)` is safe. `toRef(props, 'id')` or `toRef(() => props.id)` does it for one key.",
            "`toValue(x)` (3.3+) reads a ref, getter or plain value. `isRef`, `unref`, `isReactive`, `readonly`, `toRaw` and `markRaw` are the other common helpers."
          ],
          table: {
            head: ["", "ref()", "reactive()"],
            rows: [
              ["Value types", "Any (primitive or object)", "Objects, arrays, Map, Set only"],
              ["Access in script", "`count.value`", "`state.count`"],
              ["Access in template", "`count` (auto-unwrapped)", "`state.count`"],
              ["Reassign whole value", "Yes: `x.value = newObj`", "No: breaks the link"],
              ["Destructure", "Fine (it is one object)", "Loses reactivity; use `toRefs`"],
              ["Under the hood", "Class with getter/setter (`RefImpl`)", "Proxy over the raw object"]
            ]
          },
          code: {
            src: `import { ref, reactive, toRefs, watch } from 'vue'

const count = ref(0)
count.value++                           // .value in script

const state = reactive({ x: 0, y: 0, list: [ref(1)] })
state.x++                               // no .value

const total = ref(10)
const box = reactive({ total })
console.log(box.total)                  // 10, unwrapped inside a reactive object
console.log(state.list[0].value)        // 1, NOT unwrapped inside arrays

let { x } = state                       // plain number, no longer reactive
const { y } = toRefs(state)             // ref linked to state.y
y.value = 5                             // state.y is now 5

watch(() => state.x, v => console.log('x ->', v))   // watch a property via a getter`
          },
          tips: [
            "`watch(state.x, ...)` is wrong because it passes a plain number. Use a getter: `watch(() => state.x, ...)`.",
            "In templates, unwrapping only applies to **top-level** refs. `{{ obj.count + 1 }}` where `obj = { count: ref(1) }` (a plain object) shows `[object Object]1`."
          ],
          qa: [
            ["Difference between `ref` and `reactive`?", "**`ref`** works with any value, stores it under `.value`, and can be reassigned. **`reactive`** only takes objects, returns a deep Proxy you use without `.value`, but breaks if you reassign it or destructure it.\nVue's docs recommend `ref` as the main way to declare state because it has fewer pitfalls."],
            ["Why does destructuring a `reactive` object break reactivity?", "Reactivity comes from the **Proxy's `get` trap** tracking `state.x` at the moment it is read. Destructuring reads once and copies the current primitive into a local variable. Later reads of the local variable never go through the proxy. Use `toRefs(state)` to get linked refs instead."],
            ["What is ref unwrapping?", "Vue automatically reads `.value` for you in some places: **top-level refs in templates**, and refs nested as properties of a `reactive` object. It does not unwrap refs inside reactive arrays or collections like Map, and not inside plain objects used in templates."],
            ["When would you use `toRef` / `toRefs`?", "When you need to **pass part of reactive state around without losing the link**: returning state from a composable so callers can destructure, or passing `toRef(props, 'id')` / `() => props.id` into a composable that should react to prop changes."]
          ]
        },
        {
          id: "computed-watch", t: "computed vs watch vs watchEffect", level: "mid",
          tldr: "`computed` derives a cached value; `watch` and `watchEffect` run side effects when reactive data changes.",
          points: [
            "`computed(getter)` is **lazy and cached**: it recomputes only when a dependency changed and someone reads it. Getters should be **pure** (no fetches, no mutations).",
            "Writable computed: `computed({ get, set })`. Since 3.4, a computed only triggers its dependents if its **value actually changed**.",
            "`watch(source, cb, opts)`: source is a ref, a getter, a reactive object (implicitly deep) or an array of these. The callback gets `(newVal, oldVal, onCleanup)` and is **lazy** unless `immediate: true`.",
            "Options: `deep` (3.5 also accepts a depth number), `immediate`, `once` (3.4+), and `flush: 'pre' | 'post' | 'sync'`. Default `pre` runs before the component's DOM update; `'post'` (or `watchPostEffect`) lets you read the updated DOM.",
            "`watchEffect(fn)` runs **immediately** and tracks whatever it reads **synchronously**. Reads after the first `await` are not tracked.",
            "Cancel stale async work with `onWatcherCleanup()` (3.5+) or the `onCleanup` argument. Watchers created in `setup` stop on unmount; watchers created asynchronously must be stopped with the returned handle."
          ],
          table: {
            head: ["", "computed", "watch", "watchEffect"],
            rows: [
              ["Purpose", "Derive a value", "Side effect on specific source", "Side effect, auto deps"],
              ["Returns", "Read-only ref (cached)", "Stop handle", "Stop handle"],
              ["Dependencies", "Auto-tracked", "Explicit source", "Auto-tracked (sync part only)"],
              ["Runs initially?", "Lazy, on first read", "No (unless `immediate`)", "Yes"],
              ["Old value", "Previous value as getter arg (3.4+)", "Yes", "No"],
              ["Async allowed?", "No", "Yes", "Yes"]
            ]
          },
          code: [
            {
              title: "Typical usage (Vue)",
              src: `import { ref, computed, watch, watchEffect, onWatcherCleanup } from 'vue'

const first = ref('Ada'), last = ref('Lovelace'), userId = ref(1)

const fullName = computed(() => \`\${first.value} \${last.value}\`)   // derived, cached

watch(userId, async (id, oldId) => {                 // explicit source, old/new values
  const ctrl = new AbortController()
  onWatcherCleanup(() => ctrl.abort())               // cancel the stale request (3.5+)
  const res = await fetch(\`/api/users/\${id}\`, { signal: ctrl.signal })
}, { immediate: true })

watchEffect(() => {                                  // runs now, tracks what it reads
  document.title = fullName.value
})`
            },
            {
              title: "Why computed is lazy and cached (plain-JS model)",
              src: `// Minimal ref + lazy, cached computed (dirty flag), like Vue's design
let active = null;
class Ref {
  constructor(v) { this._v = v; this.subs = new Set(); }
  get value() { if (active) this.subs.add(active); return this._v; }
  set value(v) {
    if (Object.is(v, this._v)) return;
    this._v = v;
    [...this.subs].forEach(s => s.notify());
  }
}
class Computed {
  constructor(getter) { this.getter = getter; this.dirty = true; }
  notify() { this.dirty = true; }          // just mark stale, do not recompute
  get value() {
    if (this.dirty) {
      const prev = active; active = this;
      try { this._v = this.getter(); } finally { active = prev; }
      this.dirty = false;
    }
    return this._v;
  }
}

let runs = 0;
const price = new Ref(10), qty = new Ref(2);
const total = new Computed(() => { runs++; return price.value * qty.value; });

console.log('before read, runs =', runs);              // lazy
console.log(total.value, total.value, 'runs =', runs); // cached
qty.value = 3;
console.log('after write, runs =', runs);              // still lazy
console.log(total.value, 'runs =', runs);`,
              out: `before read, runs = 0
20 20 runs = 1
after write, runs = 1
30 runs = 2`
            }
          ],
          tips: [
            "Do not use a watcher to keep one piece of state in sync with another. That is what `computed` is for.",
            "Watching a reactive object gives the **same object** as new and old value, because it was mutated in place."
          ],
          qa: [
            ["Difference between `computed` and `watch`?", "**`computed`** produces a **value** from other state. It is cached and only recalculates when its dependencies change, and it should have no side effects. **`watch`** runs a **side effect** (API call, logging, localStorage) when a source changes and gives you old and new values.\nRule: if you are computing something to display, use computed; if you are doing something, use watch."],
            ["Difference between `watch` and `watchEffect`?", "**`watch`** watches an **explicit source**, is lazy by default, and gives old and new values. **`watchEffect`** runs immediately and **auto-tracks** every reactive value it reads synchronously, with no old value.\n`watch` is more precise; `watchEffect` is shorter when the effect uses many sources."],
            ["Why is a computed better than a method for derived data?", "A method runs on **every re-render**. A computed is **cached** on its reactive dependencies, so an expensive filter or sort runs only when its inputs change. A computed is also a ref, so other computeds and watchers can depend on it."],
            ["How do you handle race conditions in a watcher that fetches data?", "Register a **cleanup** that runs before the next execution: `onWatcherCleanup(() => controller.abort())` in 3.5+, or the third `onCleanup` argument of the callback. Then a fast second change aborts or ignores the first, stale response."],
            ["When do watcher callbacks run relative to DOM updates?", "By default (`flush: 'pre'`) after parent updates and **before** the owner component's DOM is patched, batched once per tick. Use `flush: 'post'` / `watchPostEffect` to see the updated DOM, or `flush: 'sync'` to run immediately on every change (rarely a good idea)."]
          ]
        },
        {
          id: "reactivity-internals", t: "Reactivity internals: Proxy, shallowRef & the update queue", level: "adv",
          tldr: "Reading a reactive property inside an effect **tracks** it; writing it **triggers** the effects, which Vue's scheduler batches and flushes in a microtask.",
          points: [
            "`reactive()` wraps objects in a **Proxy**. The `get` trap calls `track(target, key)`; `set` / `deleteProperty` call `trigger(target, key)`. Nested objects are proxied **lazily** on access.",
            "An **effect** (component render, computed, watcher) runs while being the active subscriber, so every tracked read records it as a dependency of that key.",
            "Proxy can intercept **new properties, deletes, array index and `length` writes, and Map/Set methods**, which Vue 2's `Object.defineProperty` could not (it needed `Vue.set`).",
            "`shallowRef` only tracks `.value` replacement; `shallowReactive` only tracks root keys. `triggerRef(r)` forces an update after mutating a shallow ref. `markRaw(obj)` stops an object from ever being proxied (e.g. a map SDK instance).",
            "Component updates are **queued, deduplicated and flushed** in a microtask (sorted parent before child). So 100 synchronous changes cause one re-render.",
            "`nextTick()` returns a promise that resolves **after the current flush**. Use `await nextTick()` before measuring or focusing DOM you just changed."
          ],
          code: [
            {
              title: "Proxy-based track/trigger in plain JS",
              src: `// targetMap: WeakMap<target, Map<key, Set<effect>>>
const targetMap = new WeakMap();
let activeEffect = null;

function track(target, key) {
  if (!activeEffect) return;
  let deps = targetMap.get(target);
  if (!deps) targetMap.set(target, (deps = new Map()));
  let dep = deps.get(key);
  if (!dep) deps.set(key, (dep = new Set()));
  dep.add(activeEffect);
}
function trigger(target, key) {
  const dep = targetMap.get(target)?.get(key);
  if (dep) [...dep].forEach(fn => fn());
}
function reactive(obj) {
  return new Proxy(obj, {
    get(t, k, r) { track(t, k); return Reflect.get(t, k, r); },
    set(t, k, v, r) {
      const old = t[k];
      const ok = Reflect.set(t, k, v, r);
      if (old !== v) trigger(t, k);
      return ok;
    }
  });
}
function effect(fn) {
  const run = () => { activeEffect = run; try { fn(); } finally { activeEffect = null; } };
  run();
}

const state = reactive({ count: 1, name: 'Ada' });
effect(() => console.log('render count =', state.count));
state.count++;            // tracked key: effect re-runs
state.name = 'Grace';     // not read by the effect: nothing happens
state.count = 2;          // same value: no trigger

const { count } = state;  // destructuring copies a plain number
state.count = 5;
console.log('destructured:', count, '| live:', state.count);`,
              out: `render count = 1
render count = 2
render count = 5
destructured: 2 | live: 5`
            },
            {
              title: "Batched updates and nextTick in plain JS",
              src: `// Mini scheduler: many state changes -> one batched render per tick
const queue = new Set();
const resolved = Promise.resolve();
let flushPromise = null;

function queueJob(job) {
  queue.add(job);                          // a Set dedupes the same job
  if (!flushPromise) {
    flushPromise = resolved.then(() => {
      queue.forEach(j => j());
      queue.clear();
      flushPromise = null;
    });
  }
}
const nextTick = fn => (flushPromise || resolved).then(fn);

let count = 0, dom = 0;
const render = () => { dom = count; console.log('render, dom =', dom); };
const setCount = v => { count = v; queueJob(render); };

setCount(1); setCount(2); setCount(3);
console.log('sync: state =', count, 'dom =', dom);
nextTick(() => console.log('nextTick: dom =', dom));`,
              out: `sync: state = 3 dom = 0
render, dom = 3
nextTick: dom = 3`
            },
            {
              title: "In a component",
              src: `import { ref, shallowRef, triggerRef, nextTick, markRaw } from 'vue'

const items = ref(['a'])
async function add(listEl) {
  items.value.push('b')
  console.log(listEl.children.length)   // still old DOM
  await nextTick()
  console.log(listEl.children.length)   // updated DOM
}

const rows = shallowRef(bigArray)       // no deep proxying of 50k rows
rows.value = [...rows.value, newRow]    // replace .value -> triggers
rows.value[0].name = 'x'; triggerRef(rows)   // or force it after a mutation

const chart = markRaw(new ChartLib())   // never make 3rd-party instances reactive`
            }
          ],
          tips: [
            "`reactive(obj) !== obj`. Mutating the raw original does not trigger updates. Always use the proxy.",
            "Identity checks on reactive arrays can fail: `list.includes(rawObj)` is handled by Vue, but storing proxies in a `Set` of raw objects is a common bug. Use `toRaw` when comparing."
          ],
          qa: [
            ["How does Vue 3's reactivity system work?", "Reactive objects are **Proxies**. When an **effect** (a render function, computed or watcher) runs, every property it reads calls **`track`**, which records the effect in a dependency map `WeakMap<target, Map<key, Dep>>`. When a property is written, **`trigger`** looks up that key's effects and schedules them.\n`ref` does the same with a getter/setter on `.value`. Component re-renders go through a scheduler that batches them."],
            ["Why did Vue 3 switch from `Object.defineProperty` to Proxy?", "`defineProperty` must convert each existing key up front, so Vue 2 could **not detect added or deleted properties** or `arr[i] = x` / `arr.length = 0`; you needed `Vue.set`. It also walked the whole object eagerly at init.\nA **Proxy** intercepts all operations on the object, including new keys, deletes, `in`, iteration and Map/Set, and converts nested objects lazily. The trade-off is no IE11 support."],
            ["What is `nextTick` and when do you need it?", "Vue **batches** DOM updates: state changes queue a re-render that runs in a microtask. So right after `count.value++` the DOM is still old. **`nextTick()`** returns a promise that resolves after the pending flush. Use `await nextTick()` to measure, scroll or focus elements that just changed."],
            ["When would you use `shallowRef` or `markRaw`?", "For **large or external data** where deep reactivity wastes memory and CPU: big read-only lists, API responses you always replace, or class instances from libraries (maps, charts, editors). `shallowRef` tracks only `.value` replacement; `markRaw` prevents proxying entirely."]
          ],
          hood: {
            impl: "Vue keeps a global map from each raw object to its keys, and from each key to the set of effects that read it; `trigger` schedules those effects into a deduplicated queue.",
            diagram: `  effect runs (render / computed / watcher)
        │ reads state.count
        ▼
┌──────────────┐  get trap   ┌──────────────────────────────────┐
│ Proxy(state) │────track───►│ targetMap: WeakMap               │
└──────┬───────┘             │   state ─► Map                   │
       │ set trap            │             'count' ─► Dep{e1,e2}│
       ▼                     └──────────────┬───────────────────┘
   trigger(state,'count') ──────────────────┘ look up effects
        │
        ▼
┌────────────────────┐  microtask  ┌─────────────────────────┐
│ scheduler queue    │────────────►│ flush: sorted by parent │
│ (deduped jobs)     │             │ → child, run each once  │
└────────────────────┘             └────────────┬────────────┘
                                                ▼
                                     nextTick() promise resolves`,
            points: [
              "Since 3.5 the Dep/subscriber links are a **doubly linked list with version counters**, which cut memory use by about half and made computed values never stale.",
              "Effects re-collect their dependencies on every run, so a branch that is no longer taken (`v-if` false) stops being a dependency.",
              "A `WeakMap` keyed by the raw object means unused state can be garbage-collected even though Vue tracked it."
            ]
          }
        }
      ]
    },
    {
      g: "Components",
      items: [
        {
          id: "lifecycle", t: "Lifecycle hooks", level: "basic",
          tldr: "A component is created, mounted, updated and unmounted; hooks let you run code at each stage.",
          points: [
            "**Setup / create**: `setup()` (Composition) runs first and replaces `beforeCreate` and `created`. Reactive state exists but there is no DOM yet.",
            "**Mount**: `onBeforeMount` then `onMounted`. In `onMounted` the component's DOM exists, so you can use template refs, measure elements or start third-party libraries.",
            "**Update**: `onBeforeUpdate` / `onUpdated` run around a re-render caused by reactive changes. Do not change state in `onUpdated`; it can loop.",
            "**Unmount**: `onBeforeUnmount` / `onUnmounted`. Clean up timers, listeners, sockets and subscriptions here to avoid leaks.",
            "Others: `onActivated` / `onDeactivated` (`<KeepAlive>`), `onErrorCaptured` (child errors), `onServerPrefetch` (SSR). Debug: `onRenderTracked` / `onRenderTriggered`.",
            "Hooks must be registered **synchronously** during `setup`, not after an `await` or in a `setTimeout`, because Vue needs the current instance."
          ],
          table: {
            title: "Options API vs Composition API names",
            head: ["Options API", "Composition API", "Typical use"],
            rows: [
              ["`beforeCreate` / `created`", "`setup()` itself", "Init state, start fetch"],
              ["`beforeMount`", "`onBeforeMount`", "Rare"],
              ["`mounted`", "`onMounted`", "DOM access, 3rd-party libs"],
              ["`beforeUpdate` / `updated`", "`onBeforeUpdate` / `onUpdated`", "Read DOM before/after patch"],
              ["`beforeUnmount` (Vue 2: `beforeDestroy`)", "`onBeforeUnmount`", "Start teardown"],
              ["`unmounted` (Vue 2: `destroyed`)", "`onUnmounted`", "Clear timers, listeners"]
            ]
          },
          code: {
            lang: "html",
            src: `<script setup>
import { ref, onMounted, onUnmounted, useTemplateRef } from 'vue'

const width = ref(window.innerWidth)
const box = useTemplateRef('box')
const onResize = () => (width.value = window.innerWidth)

onMounted(() => {
  window.addEventListener('resize', onResize)
  console.log('box height', box.value.offsetHeight)   // DOM is ready
})
onUnmounted(() => window.removeEventListener('resize', onResize))
</script>

<template><div ref="box">width: {{ width }}</div></template>`
          },
          tips: [
            "Parent `onMounted` runs **after** all its children's `onMounted`, because children mount first.",
            "During SSR only `setup` (and `onServerPrefetch`) run. `onMounted` and later hooks are client-only, so put browser-only code there."
          ],
          qa: [
            ["Explain the Vue component lifecycle.", "Vue first runs **`setup`** (Options: `beforeCreate`/`created`) to set up reactive state. Then it compiles/renders and **mounts** (`onBeforeMount`, `onMounted`). Whenever reactive data used in render changes, it **updates** (`onBeforeUpdate`, `onUpdated`). Finally, when removed, it **unmounts** (`onBeforeUnmount`, `onUnmounted`), where you clean up side effects."],
            ["Where should you fetch data: `created`/`setup` or `mounted`?", "If you do not need the DOM, start it in **`setup`/`created`** so the request begins earlier; it also runs on the server for SSR. Use **`onMounted`** when you need the DOM or the code is browser-only. In Nuxt use `useFetch`/`useAsyncData`, which handle SSR and hydration."],
            ["In what order do parent and child hooks run?", "Parent `setup` and `onBeforeMount` run first, then each child goes through its setup and mount, and the **parent's `onMounted` runs last**. Unmount works similarly: the parent's `onBeforeUnmount` runs first, the children unmount, then the parent's `onUnmounted`."]
          ]
        },
        {
          id: "props-emits", t: "Props, emits & provide/inject", level: "basic",
          tldr: "Props pass data down, emits send events up, and provide/inject passes data to any descendant without prop drilling.",
          points: [
            "**Props** are declared with `defineProps` (types, `required`, `default`, `validator`). They are **one-way and read-only**; Vue warns if a child mutates one.",
            "To change a prop's value, **emit** an event and let the parent update it, or copy it into a local `ref` if it is only an initial value.",
            "**Emits** are declared with `defineEmits` and fired with `emit('save', payload)`. Parent listens with `@save`. Declaring them documents the API and keeps them out of `$attrs`.",
            "**Fallthrough attributes**: attributes and listeners not declared as props/emits (like `class`, `id`, `@click`) land on the child's root element. Turn off with `inheritAttrs: false` and bind `$attrs` yourself.",
            "**provide / inject**: an ancestor calls `provide(key, value)`, any descendant calls `inject(key, default)`. Provide a ref to keep it reactive, and expose a function for changes. Use a `Symbol` / `InjectionKey` for keys.",
            "Mutating object props (`props.user.name = 'x'`) is not blocked by Vue but breaks one-way data flow. Avoid it."
          ],
          table: {
            title: "Choosing a communication pattern",
            head: ["Need", "Use", "Note"],
            rows: [
              ["Parent → child data", "Props", "Read-only in the child"],
              ["Child → parent signal", "Emits", "Parent updates its own state"],
              ["Two-way form value", "`v-model` / `defineModel`", "Prop + update event"],
              ["Pass markup into child", "Slots", "Scoped slots pass data back"],
              ["Deep descendants", "provide / inject", "Theme, form context, i18n"],
              ["Unrelated components / global", "Pinia store", "Devtools, SSR safe"],
              ["Imperative call on child", "Template ref + `defineExpose`", "Use sparingly"]
            ]
          },
          code: [
            {
              title: "Props and emits",
              lang: "html",
              src: `<script setup>
const props = defineProps({
  item: { type: Object, required: true },
  qty: { type: Number, default: 1, validator: v => v > 0 }
})
const emit = defineEmits(['update:qty', 'remove'])
</script>

<template>
  <span>{{ item.name }}</span>
  <button @click="emit('update:qty', props.qty + 1)">+</button>
  <button @click="emit('remove', item.id)">x</button>
</template>`
            },
            {
              title: "provide / inject with a typed key",
              lang: "ts",
              src: `// theme.ts
import { inject, provide, ref, readonly, type InjectionKey, type Ref } from 'vue'

interface ThemeCtx { theme: Readonly<Ref<'light' | 'dark'>>; toggle: () => void }
export const ThemeKey: InjectionKey<ThemeCtx> = Symbol('theme')

export function provideTheme() {          // call in the ancestor's setup
  const theme = ref<'light' | 'dark'>('light')
  const toggle = () => (theme.value = theme.value === 'light' ? 'dark' : 'light')
  provide(ThemeKey, { theme: readonly(theme), toggle })
}
export function useTheme() {             // call in any descendant
  const ctx = inject(ThemeKey)
  if (!ctx) throw new Error('useTheme() needs provideTheme() above it')
  return ctx
}`
            }
          ],
          tips: [
            "Provide `readonly(state)` plus mutation functions so descendants cannot change shared state behind the provider's back.",
            "`app.provide()` makes a value available to every component in the app (plugins use this)."
          ],
          qa: [
            ["What is one-way data flow and why does Vue enforce it for props?", "Data flows **from parent to child** through props; the child can't write back directly, it emits events. This keeps a **single owner** for every piece of state, so you can always find where a change came from. If children could mutate props, a parent's state could change from anywhere."],
            ["How do you pass data from child to parent?", "The child **emits** a custom event with a payload (`emit('select', id)`), and the parent listens (`@select=\"onSelect\"`) and updates its own state. For form-style values use `v-model`/`defineModel`, which is the same mechanism."],
            ["What is prop drilling and how does Vue solve it?", "Prop drilling is passing a prop through many middle components that do not use it just to reach a deep child. Vue solves it with **provide/inject**: the ancestor provides, any descendant injects. For truly global state, use a **Pinia** store."],
            ["Is injected data reactive?", "Only if you provide something reactive. `provide('count', count)` with a **ref** stays reactive; `provide('count', count.value)` passes a one-time snapshot. Wrap it in `readonly()` and expose update functions to keep mutations in the provider."],
            ["What are fallthrough attributes?", "Attributes and `v-on` listeners passed to a component that it did not declare as props or emits. Vue adds them to the component's **single root element** automatically. With multiple roots, or `inheritAttrs: false`, you bind them manually with `v-bind=\"$attrs\"`."]
          ]
        },
        {
          id: "slots", t: "Slots: default, named & scoped", level: "mid",
          tldr: "Slots let a parent pass template content into a child; scoped slots let the child pass data back to that content.",
          points: [
            "**Default slot**: `<slot>Fallback</slot>` in the child; anything between the parent's component tags goes there.",
            "**Named slots**: `<slot name=\"header\" />` in the child, `<template #header>` (`v-slot:header`) in the parent.",
            "**Scoped slots**: the child passes props to the slot (`<slot :item=\"item\" />`) and the parent receives them (`<template #default=\"{ item }\">`). The content is compiled in the **parent's** scope.",
            "Use scoped slots for **renderless / headless components**: the child owns logic and data, the parent owns markup (lists, tables, dropdowns).",
            "In Vue 3 all slots are **functions** (`this.$slots`), called lazily by the child. Vue 2's `$scopedSlots` was merged into `$slots`.",
            "Check if a slot was provided with `useSlots()` / `$slots.footer` to skip wrapper markup."
          ],
          code: [
            {
              title: "Child: DataList.vue",
              lang: "html",
              src: `<script setup>
defineProps({ items: Array })
</script>

<template>
  <header v-if="$slots.header"><slot name="header" /></header>
  <ul>
    <li v-for="(item, index) in items" :key="item.id">
      <slot :item="item" :index="index">{{ item.name }}</slot>  <!-- fallback -->
    </li>
  </ul>
</template>`
            },
            {
              title: "Parent",
              lang: "html",
              src: `<DataList :items="users">
  <template #header>Users</template>
  <template #default="{ item, index }">
    {{ index + 1 }}. <strong>{{ item.name }}</strong>
  </template>
</DataList>`
            }
          ],
          tips: [
            "Slot content cannot read the child's state unless the child passes it as slot props.",
            "When mixing a default scoped slot with named slots, use an explicit `<template #default=\"...\">`, not `v-slot` on the component tag."
          ],
          qa: [
            ["What is a scoped slot?", "A slot where the **child passes data to the parent's slot content**. The child writes `<slot :item=\"item\" />`, and the parent receives `#default=\"{ item }\"`. The child controls data and logic; the parent controls how each item looks."],
            ["Slots vs props: when do you use which?", "Use **props for data** and configuration. Use **slots for markup**: when the parent should decide what is rendered inside the child (cards, layouts, modals, table cells). Scoped slots combine both: the child provides data and the parent renders it."],
            ["What is a renderless component?", "A component that contains **only logic** and renders nothing of its own except a scoped slot with its state and methods, e.g. a `<MouseTracker v-slot=\"{ x, y }\">`. In Vue 3 most of these are better written as **composables**, which avoid extra component instances."]
          ]
        },
        {
          id: "composables", t: "Composables (reusable logic)", level: "mid",
          tldr: "A composable is a `useX()` function that uses the Composition API to encapsulate and reuse stateful logic.",
          points: [
            "Naming: `useSomething`. It can create refs, computeds and watchers and register lifecycle hooks; they bind to the **calling component**.",
            "Return a **plain object of refs** (not a reactive object) so callers can destructure without losing reactivity.",
            "Accept refs, getters or plain values as input and normalise them with **`toValue()`** inside a `watchEffect` / `watch`, so the composable reacts to changes.",
            "Call composables **synchronously** at the top of `<script setup>` / `setup()`. Each call creates **new state**; for shared state, create the state outside the function (module scope) or use Pinia.",
            "Clean up side effects in `onUnmounted` (or rely on watchers, which stop automatically).",
            "**VueUse** is a large library of ready-made composables (`useMouse`, `useLocalStorage`, `useFetch`, `useDebounceFn`)."
          ],
          table: {
            head: ["", "Mixins (Vue 2 style)", "Composables"],
            rows: [
              ["Source of properties", "Unclear (merged into `this`)", "Explicit return values"],
              ["Name clashes", "Silent overwrite", "Rename on destructure"],
              ["Parameters", "Awkward", "Normal function arguments"],
              ["Types", "Hard to infer", "Fully typed"],
              ["Extra instances", "No", "No (unlike renderless components)"]
            ]
          },
          code: {
            title: "useFetch composable",
            src: `import { ref, watchEffect, toValue, onWatcherCleanup } from 'vue'

export function useFetch(url) {           // url can be a string, ref or getter
  const data = ref(null)
  const error = ref(null)
  const loading = ref(false)

  watchEffect(async () => {
    const ctrl = new AbortController()
    onWatcherCleanup(() => ctrl.abort())  // must be registered before any await
    const u = toValue(url)                // tracked: re-run when url changes
    loading.value = true; error.value = null
    try {
      const res = await fetch(u, { signal: ctrl.signal })
      data.value = await res.json()
    } catch (e) {
      if (e.name !== 'AbortError') error.value = e
    } finally {
      loading.value = false
    }
  })
  return { data, error, loading }         // plain object of refs
}

// in a component:
// const { data: user, loading } = useFetch(() => \`/api/users/\${props.id}\`)`
          },
          tips: [
            "Calling a composable inside an `async` function after `await` breaks hooks and auto-cleanup because there is no current component instance.",
            "Passing `props.id` directly gives a snapshot. Pass `() => props.id` or `toRef(props, 'id')`."
          ],
          qa: [
            ["What is a composable?", "A function, named `useX`, that uses **Composition API primitives** (refs, computed, watchers, lifecycle hooks) to package stateful logic for reuse: mouse position, fetching, form validation, pagination. Each component that calls it gets its own state, and hooks inside attach to that component."],
            ["Composables vs mixins?", "Composables are **explicit**: you see exactly what you import and what is returned, can rename results, can pass arguments, and get full type inference. Mixins merge into `this` implicitly, cause name collisions and hide where data comes from. That is why Vue 3 recommends composables."],
            ["How do you share state between components with a composable?", "Declare the state **outside** the function at module level, so every caller gets the same refs (a simple global store). It works for client-only apps, but in **SSR** module state is shared between requests, so use Pinia (or provide/inject) there."]
          ]
        },
        {
          id: "builtins", t: "Teleport, KeepAlive, Suspense, Transition & async components", level: "adv",
          tldr: "Built-in components solve rendering problems: render elsewhere, cache instances, wait for async deps and animate enter/leave.",
          points: [
            "**`<Teleport to=\"body\">`** renders its content into another DOM node while keeping it a logical child (props, events, provide/inject still work). Used for modals, toasts and tooltips. `defer` (3.5+) lets the target be rendered later in the same tick; `disabled` renders it in place.",
            "**`<KeepAlive>`** caches inactive component instances instead of unmounting them, so tabs keep state. `include` / `exclude` (by component name) and `max` (LRU limit). Hooks: `onActivated` / `onDeactivated`.",
            "**`<Suspense>`** (still **experimental**) shows a `#fallback` until async descendants are resolved: components with top-level `await` in `<script setup>` or async components.",
            "**`<Transition>`** / **`<TransitionGroup>`** add enter/leave CSS classes (`v-enter-from`, `v-enter-active`, `v-leave-to`, ...) or JS hooks; `TransitionGroup` also animates list moves.",
            "**`defineAsyncComponent(() => import('./Heavy.vue'))`** loads a component only when it renders (code splitting), with options for loading/error components, delay and timeout. Since 3.5 it also supports lazy hydration strategies such as `hydrateOnVisible()`."
          ],
          table: {
            head: ["Component", "Solves", "Gotcha"],
            rows: [
              ["`<Teleport>`", "Modal stacking / overflow clipping", "Target must exist when mounted (or use `defer`)"],
              ["`<KeepAlive>`", "Keep state of switched views", "Memory grows; set `max`, match by component `name`"],
              ["`<Suspense>`", "Coordinated loading of async trees", "Experimental API"],
              ["`<Transition>`", "Enter/leave animation", "Single child element only"],
              ["`defineAsyncComponent`", "Code splitting", "Handle loading and error states"]
            ]
          },
          code: {
            lang: "html",
            src: `<script setup>
import { ref, shallowRef, defineAsyncComponent } from 'vue'
import TabA from './TabA.vue'
const TabB = defineAsyncComponent(() => import('./TabB.vue'))   // separate chunk

const current = shallowRef(TabA)
const open = ref(false)
</script>

<template>
  <KeepAlive :max="5">
    <component :is="current" />                  <!-- state kept when switching -->
  </KeepAlive>

  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="modal">Hello</div>
    </Transition>
  </Teleport>

  <Suspense>
    <Dashboard />                                <!-- uses top-level await -->
    <template #fallback>Loading…</template>
  </Suspense>
</template>`
          },
          tips: [
            "Store component definitions in `shallowRef`, not `ref`, so Vue does not make the component object deeply reactive (it warns if you do).",
            "`KeepAlive`'s `include` matches the component's `name` option. With `<script setup>` the name is inferred from the file name, or set it with `defineOptions({ name })`."
          ],
          qa: [
            ["What is `<Teleport>` and when would you use it?", "It renders a part of a component's template into a **different place in the DOM**, usually `body`, while it stays a logical child. It is used for **modals, toasts and dropdowns** that would otherwise be clipped by `overflow: hidden` or trapped by `z-index` stacking contexts of the parent."],
            ["What does `<KeepAlive>` do?", "It **caches component instances** when they are switched out (dynamic components or router views) instead of unmounting them. Their state and DOM survive, and `onActivated`/`onDeactivated` fire instead of mount/unmount. Limit memory with `max` (least recently used is evicted) and `include`/`exclude`."],
            ["How do you lazy-load a component in Vue?", "With **`defineAsyncComponent(() => import('./Comp.vue'))`**. The bundler creates a separate chunk that is fetched the first time the component renders. You can add `loadingComponent`, `errorComponent`, `delay` and `timeout`. For routes, pass `() => import(...)` directly as the route's `component`."],
            ["What is `<Suspense>`?", "An **experimental** built-in that renders a fallback while any async dependency in its subtree is pending (async `setup` / top-level `await`, async components), then shows the content once all resolve. Nuxt uses it internally for pages; in plain Vue apps many teams still use explicit loading state instead."]
          ]
        }
      ]
    },
    {
      g: "State, routing & Nuxt",
      items: [
        {
          id: "pinia", t: "State management: Pinia vs Vuex", level: "mid",
          tldr: "Pinia is Vue's official store: simple `defineStore` with state, getters and actions, no mutations, great TypeScript and devtools.",
          points: [
            "A store is created with `defineStore('id', ...)` in **options style** (`state`, `getters`, `actions`) or **setup style** (a function returning refs, computeds and functions).",
            "Actions can be sync or async and mutate state directly. There are **no mutations** and no `commit`/`dispatch` strings.",
            "Destructuring a store loses reactivity for state/getters. Use **`storeToRefs(store)`** for them; actions can be destructured directly.",
            "Stores are **modular by default** (one file per store, no nested modules) and tree-shakable. Stores can use other stores.",
            "Extras: `$patch`, `$reset` (options stores), `$subscribe`, plugins (e.g. persistence), Vue devtools time travel, and SSR support.",
            "**Vuex** is in maintenance mode. Pinia is the recommended choice for new Vue 3 apps."
          ],
          table: {
            head: ["", "Vuex 4", "Pinia"],
            rows: [
              ["Status", "Maintenance mode", "Official, recommended"],
              ["Changing state", "Mutations (sync) + actions", "Actions or direct assignment"],
              ["Structure", "One store with nested modules", "Many flat, independent stores"],
              ["Calling", "`commit('type')` / `dispatch('type')` strings", "Plain method calls"],
              ["TypeScript", "Verbose, weak inference", "Inferred automatically"],
              ["Composition API", "Possible, awkward", "Setup stores are composables"]
            ]
          },
          code: {
            title: "Setup store + usage",
            src: `// stores/cart.js
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useCartStore = defineStore('cart', () => {
  const items = ref([])                                  // state
  const total = computed(() =>                           // getter
    items.value.reduce((s, i) => s + i.price * i.qty, 0))
  function add(product) {                                // action
    const found = items.value.find(i => i.id === product.id)
    found ? found.qty++ : items.value.push({ ...product, qty: 1 })
  }
  async function checkout() { await api.post('/orders', items.value); items.value = [] }
  return { items, total, add, checkout }
})

// in a component
import { storeToRefs } from 'pinia'
const cart = useCartStore()
const { items, total } = storeToRefs(cart)   // keep reactivity
const { add } = cart                         // actions are fine to destructure`
          },
          tips: [
            "Setup stores must return **every** state ref for devtools, SSR and plugins to see it.",
            "Call `useXStore()` inside `setup` or functions, not at module top level, so the active Pinia instance exists (especially in SSR)."
          ],
          qa: [
            ["Why choose Pinia over Vuex?", "Pinia removes **mutations** and string-based `commit`/`dispatch`, so you write less boilerplate. It has **first-class TypeScript inference**, flat modular stores instead of nested modules, works naturally with the Composition API, and is the **officially recommended** store while Vuex is in maintenance mode."],
            ["When do you need a store at all?", "When state is **shared by unrelated components** or must survive navigation: auth user, cart, feature flags, cached entities. Local UI state belongs in the component, and state for one subtree can use provide/inject. A store adds devtools, SSR-safe state and a clear place for business logic."],
            ["Why does destructuring a Pinia store break reactivity, and how do you fix it?", "The store is a **`reactive` object**, so destructuring copies the current values like any reactive object. Use **`storeToRefs(store)`**, which returns refs for state and getters only; take actions directly from the store."]
          ]
        },
        {
          id: "router", t: "Vue Router: routes, guards & lazy loading", level: "mid",
          tldr: "Vue Router maps URLs to components, supports nested and dynamic routes, guards for auth, and lazy-loaded route chunks.",
          points: [
            "Create with `createRouter({ history: createWebHistory(), routes })`. `createWebHashHistory` uses `#/path` and needs no server config; HTML5 history needs a server fallback to `index.html`.",
            "Dynamic segments: `/users/:id` → `route.params.id`. Use `useRoute()` (current route) and `useRouter()` (navigation: `push`, `replace`, `back`).",
            "Going from `/users/1` to `/users/2` **reuses** the component, so lifecycle hooks do not run again. Watch `() => route.params.id` or use `onBeforeRouteUpdate`.",
            "**Guards**: global (`beforeEach`, `beforeResolve`, `afterEach`), per-route (`beforeEnter`), in-component (`onBeforeRouteLeave`, `onBeforeRouteUpdate`). Return `false` to cancel, a route location to redirect, or nothing to continue. The `next()` argument is optional in Vue Router 4.",
            "**Lazy loading**: `component: () => import('./views/Admin.vue')` creates a separate chunk loaded on first visit.",
            "Other features: nested routes with `<RouterView>`, named views, `meta` fields (`requiresAuth`), `scrollBehavior`, and `props: true` to pass params as props."
          ],
          code: {
            src: `import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes = [
  { path: '/', component: () => import('@/views/Home.vue') },
  { path: '/users/:id', component: () => import('@/views/User.vue'), props: true },
  { path: '/admin', component: () => import('@/views/Admin.vue'),
    meta: { requiresAuth: true, role: 'admin' } },
  { path: '/:pathMatch(.*)*', component: () => import('@/views/NotFound.vue') }
]

export const router = createRouter({ history: createWebHistory(), routes })

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.requiresAuth && !auth.isLoggedIn)
    return { path: '/login', query: { redirect: to.fullPath } }   // redirect
  if (to.meta.role && auth.role !== to.meta.role) return false     // cancel
})                                                                 // undefined = continue`
          },
          tips: [
            "Client-side guards are for **UX only**. The API must still check authorisation on every request.",
            "Forgetting the server fallback with `createWebHistory` gives 404s when users refresh a deep link."
          ],
          qa: [
            ["What are navigation guards and what types exist?", "Functions that run during navigation and can **allow, cancel or redirect** it. **Global**: `beforeEach`, `beforeResolve`, `afterEach` (cannot cancel). **Per-route**: `beforeEnter`. **In-component**: `onBeforeRouteUpdate`, `onBeforeRouteLeave` (e.g. \"unsaved changes\" confirm). Typical use is auth checks using `to.meta`."],
            ["Hash mode vs history mode?", "**Hash mode** keeps the route after `#`, which the browser never sends to the server, so it works on any static host but has ugly URLs and is weaker for SEO. **History mode** uses clean URLs with the History API, but the server must return `index.html` for unknown paths."],
            ["Why does my component not refetch when the route param changes?", "Vue Router **reuses the same component instance** when only params change, so `onMounted` does not run again. Watch the param (`watch(() => route.params.id, load, { immediate: true })`), use `onBeforeRouteUpdate`, or force a re-mount with `<RouterView :key=\"route.fullPath\" />`."],
            ["How do you lazy-load routes and why?", "Use a dynamic import as the component: `component: () => import('./Admin.vue')`. The bundler splits each into its own **chunk**, so the initial bundle is smaller and code for a page loads only when the user visits it."]
          ]
        },
        {
          id: "nuxt", t: "Nuxt basics: SSR, file routing & data fetching", level: "adv",
          tldr: "Nuxt is the Vue meta-framework: file-based routing, server-side rendering, auto-imports and a built-in server (Nitro).",
          points: [
            "**File-based routing**: files in `pages/` become routes (`pages/users/[id].vue` → `/users/:id`). `layouts/`, `middleware/` (route guards), `plugins/` and `server/api/` follow conventions too.",
            "Nuxt 4 (2025) puts app code in an **`app/`** directory by default (`app/pages`, `app/components`), with `server/` and `shared/` at the root. Existing Nuxt 3 layouts still work.",
            "**Universal rendering** (default): the server renders HTML for the first request, then the client **hydrates** it and continues as an SPA. Benefits: faster first paint and SEO.",
            "Rendering modes per route via `routeRules`: SSR, prerender (SSG), SWR / ISR caching, or client-only (`ssr: false`).",
            "Fetch data with **`useFetch`** / **`useAsyncData`**: they run on the server, serialise the result into the payload, and **do not refetch on hydration**. `$fetch` alone in setup would run twice (server and client).",
            "Auto-imports for components, composables and Vue APIs. `server/api/*.ts` files become API endpoints served by **Nitro**."
          ],
          table: {
            head: ["Mode", "HTML built", "Good for"],
            rows: [
              ["SPA (CSR)", "In the browser", "Dashboards behind login"],
              ["SSR (universal)", "Per request on server", "Dynamic, SEO-relevant pages"],
              ["SSG / prerender", "At build time", "Docs, blogs, marketing"],
              ["Hybrid (`routeRules`)", "Mix per route, with caching", "Large sites with mixed pages"]
            ]
          },
          code: {
            title: "pages/users/[id].vue",
            lang: "html",
            src: `<script setup>
const route = useRoute()                                   // auto-imported
const { data: user, status, error } = await useFetch(
  () => \`/api/users/\${route.params.id}\`)                  // SSR + no double fetch

useHead({ title: () => user.value?.name ?? 'User' })
</script>

<template>
  <p v-if="status === 'pending'">Loading…</p>
  <p v-else-if="error">Could not load user</p>
  <h1 v-else>{{ user.name }}</h1>
</template>`
          },
          tips: [
            "**Hydration mismatch**: server and client must render the same HTML. Avoid `Date.now()`, `Math.random()` or `window` checks in render; use `<ClientOnly>`, `onMounted`, or `useId()` for stable ids.",
            "Global state in a module-level `ref` leaks between users on the server. Use `useState` or Pinia."
          ],
          qa: [
            ["What does Nuxt add on top of Vue?", "Conventions and a server: **file-based routing**, layouts, middleware, **SSR/SSG/hybrid rendering**, data fetching composables that avoid double fetching, auto-imports, SEO helpers like `useHead`, and a **Nitro** server for API routes and deployment to many platforms."],
            ["What is hydration?", "After the server sends rendered HTML, the client-side Vue app **hydrates** it: it builds the virtual DOM, matches it to the existing DOM, and attaches event listeners and reactivity instead of re-creating the nodes. If the client render differs from the server HTML you get a **hydration mismatch** warning and the DOM is patched."],
            ["Why use `useFetch` instead of calling `fetch` in `onMounted` in Nuxt?", "`onMounted` only runs on the client, so the server HTML would have no data (bad for SEO and slower). `useFetch` runs **during SSR**, sends the result in the page payload, and the client **reuses** it during hydration, so the request is not repeated."]
          ]
        }
      ]
    },
    {
      g: "Internals, performance & comparisons",
      items: [
        {
          id: "vdom-compiler", t: "Virtual DOM & compiler-informed optimisations", level: "adv",
          tldr: "Vue renders a virtual DOM, but its template compiler marks what can change so the runtime diff skips static parts.",
          points: [
            "Templates compile to **render functions** that return **VNodes**. On update, the new VNode tree is **patched** against the old one and only the differences hit the real DOM.",
            "Vue only re-renders components whose **tracked dependencies** changed; a parent update does not re-render children whose props did not change. That's precise at the component level without `memo`.",
            "**Static hoisting / caching**: VNodes that never change are created once and reused on every render, and the diff skips them. Older versions hoisted them to module scope; 3.5 caches them per instance. Long static runs can be stringified to plain HTML.",
            "**Patch flags**: each dynamic node carries a bit flag (`TEXT`, `CLASS`, `STYLE`, `PROPS`...) so the patch checks only those parts.",
            "**Block tree**: a block collects its dynamic descendants into a flat array, so patching walks only dynamic nodes, not the whole tree. Structural directives (`v-if`, `v-for`) start new blocks.",
            "Keyed child diffing uses a **longest increasing subsequence** to move the fewest DOM nodes. **Vapor Mode**, an opt-in compile strategy without a virtual DOM, is in development."
          ],
          code: {
            title: "Template and (simplified) compiler output, Vue 3.5 style",
            src: `// <div>
//   <h1>Static title</h1>
//   <p :class="cls">{{ msg }}</p>
// </div>
import { createElementVNode as _el, toDisplayString as _s, normalizeClass as _nc,
  openBlock as _open, createElementBlock as _block } from 'vue'

export function render(_ctx, _cache) {
  return (_open(), _block('div', null, [
    _cache[0] || (_cache[0] = _el('h1', null, 'Static title', -1 /* CACHED */)),
    _el('p', { class: _nc(_ctx.cls) }, _s(_ctx.msg), 3 /* TEXT, CLASS */)
  ]))
}`
          },
          tips: [
            "Hand-written render functions and JSX do not get these compile-time hints, so templates are usually faster in Vue.",
            "Try the Vue SFC Playground's JS tab to see compiler output; interviewers like candidates who have looked."
          ],
          qa: [
            ["What is the virtual DOM and does Vue use it?", "A **virtual DOM** is a lightweight JS tree (VNodes) describing the UI. Vue's render functions create it; on change, Vue diffs new vs old and applies minimal DOM operations. Vue uses it, but combines it with **compile-time hints** and fine-grained component-level reactivity, so it does much less work than a naive full diff."],
            ["What are patch flags and static hoisting?", "**Static hoisting** (cached per instance since 3.5) creates VNodes that never change only once, reuses them on every render, and the diff skips them. **Patch flags** are numbers the compiler puts on dynamic nodes saying exactly what can change (only text, only class...), so the runtime checks just that instead of comparing all props."],
            ["What is a block tree?", "The compiler groups a template into **blocks**. Each block keeps a **flat list of its dynamic descendants**, gathered at render time. During patch Vue loops over that list directly, so the cost depends on the number of dynamic nodes, not the template size. `v-if` and `v-for` create nested blocks because they change the structure."],
            ["How is Vue's re-render scope different from React's?", "In Vue each component's render effect tracks exactly the state it read, so only **components that depend on the changed state re-render**, and children with unchanged props are skipped automatically. In React a state change re-renders the component and, by default, **its whole subtree** unless you use `memo` or the React Compiler."]
          ],
          hood: {
            impl: "The compiler turns the template into a render function plus metadata (hoisted nodes, patch flags, dynamic children) that the runtime patcher uses to skip work.",
            diagram: `Template ──compile──► render() + hints
                         │
             ┌───────────┴───────────────────┐
             │ Block <div>                   │
             │  dynamicChildren: [ <p> ]     │  ◄─ flat list
             │  children:                    │
             │   <h1> CACHED  (skip)         │
             │   <p> flag=TEXT|CLASS         │
             └───────────┬───────────────────┘
                         │ state change
                         ▼
   patch(block) ─► for each dynamicChild:
                     flag & TEXT  ? update textContent
                     flag & CLASS ? update className
                   (static nodes are never visited)`,
            points: [
              "Without hints the patcher must do a full diff of props and children for every node, which is what Vue does for hand-written render functions.",
              "The list of dynamic children is collected by `openBlock()` / `createElementBlock()` during render, so it costs nothing extra to build.",
              "Static content in SSR is emitted as plain strings, and during hydration static subtrees are skipped."
            ]
          }
        },
        {
          id: "performance", t: "Performance optimisation", level: "adv",
          tldr: "Load less code, render less, and keep reactivity cheap: lazy loading, stable props, shallow data, virtual lists and caching.",
          points: [
            "**Page load**: lazy-load routes and heavy components, tree-shake imports, use SSR/SSG for content pages, and analyse bundles (e.g. `rollup-plugin-visualizer`).",
            "**Props stability**: pass primitive props that change only when needed. Passing `activeId` to every row re-renders all rows; passing `:active=\"item.id === activeId\"` re-renders only two.",
            "**`v-once`** renders a subtree once; **`v-memo=\"[deps]\"`** skips re-rendering a subtree (often a large `v-for` row) unless the listed values change.",
            "**Large data**: `shallowRef` / `shallowReactive` / `markRaw` avoid deep proxies; **virtual scrolling** (e.g. `vue-virtual-scroller`) renders only visible rows.",
            "**Computed** caches derived data; since 3.4 computeds only trigger dependents when their value changes. Avoid creating new objects in computeds that feed other effects.",
            "Use `<KeepAlive>` for expensive views users switch between, debounce input-driven watchers, and avoid unnecessary component abstractions in huge lists (each instance has a cost)."
          ],
          table: {
            head: ["Problem", "Tool", "Effect"],
            rows: [
              ["Big initial bundle", "Lazy routes, `defineAsyncComponent`", "Smaller first load"],
              ["Long list (10k rows)", "Virtual scroller", "Renders only visible rows"],
              ["Huge immutable data", "`shallowRef`, `markRaw`", "No deep proxy cost"],
              ["Row re-renders on every change", "Stable props, `v-memo`", "Skip unchanged rows"],
              ["Static content", "`v-once` (compiler hoists anyway)", "Rendered once"],
              ["Re-creating views on tab switch", "`<KeepAlive>`", "Reuse instance"]
            ]
          },
          code: {
            lang: "html",
            src: `<script setup>
import { shallowRef } from 'vue'
const rows = shallowRef([])            // replaced wholesale after each fetch
const selectedId = defineModel('selected')
</script>

<template>
  <!-- re-render a row only when its own selection state or data changes -->
  <div v-for="row in rows" :key="row.id" v-memo="[row.id === selectedId, row.updatedAt]">
    <RowItem :row="row" :selected="row.id === selectedId" @click="selectedId = row.id" />
  </div>

  <footer v-once>Build {{ buildInfo }}</footer>
</template>`
          },
          tips: [
            "Measure first: Vue Devtools performance tab and the browser Performance panel show which components re-render and why (`onRenderTriggered` helps too).",
            "`v-memo` with wrong deps causes stale UI. Use it only after profiling shows a real problem."
          ],
          qa: [
            ["How would you optimise a Vue page that renders a 10,000-row table?", "First, **virtualise** it so only visible rows are in the DOM. Store the data in a **`shallowRef`** (or `markRaw`) to avoid deep proxies, and give rows **stable props** so a selection change re-renders only affected rows; add `v-memo` if profiling shows it helps. Do filtering and sorting in **computed** properties, debounce search input, and paginate or stream data from the server."],
            ["What does `v-memo` do?", "It memoises a template subtree: Vue **skips patching** the subtree if every value in the dependency array is the same as last render. It is mainly for large `v-for` lists. Unlike `v-once`, it updates when the deps change."],
            ["How do you reduce Vue bundle size and load time?", "**Lazy-load routes** and rarely used components, import only what you use from libraries (tree-shaking), prefer the runtime-only build with precompiled templates (default with Vite), compress and cache assets, and use **SSR or SSG** for content pages to improve first paint and SEO."]
          ]
        },
        {
          id: "vue2-vs-vue3", t: "Vue 2 vs Vue 3", level: "mid",
          tldr: "Vue 3 rewrote reactivity on Proxy, added the Composition API and better TypeScript, and changed several APIs; Vue 2 reached end of life on 31 Dec 2023.",
          points: [
            "Reactivity: `Object.defineProperty` (Vue 2) → **Proxy** (Vue 3). No more `Vue.set` / `Vue.delete`; new keys and array indexes are reactive.",
            "App creation: global `new Vue()` and `Vue.use` → **`createApp()`** with per-app config, plugins and components.",
            "New features: Composition API, `<script setup>`, **Fragments** (multiple root nodes), Teleport, Suspense, multiple `v-model`s, `emits` option, `defineModel`.",
            "Removed: filters (use methods/computed), `$on` / `$off` / `$once` (event bus; use mitt or a store), `.sync`, `$listeners` (merged into `$attrs`), `$children`.",
            "Renamed: `destroyed` → `unmounted`, `beforeDestroy` → `beforeUnmount`. `v-if` now beats `v-for` in priority. `v-model` uses `modelValue`.",
            "Smaller and faster: tree-shakable APIs, compiler optimisations, written in **TypeScript**. Vue 2.7 backported the Composition API to ease migration."
          ],
          table: {
            head: ["Area", "Vue 2", "Vue 3"],
            rows: [
              ["Reactivity", "`Object.defineProperty`", "Proxy"],
              ["Add new property", "`Vue.set(obj, key, v)`", "`obj.key = v`"],
              ["App bootstrap", "`new Vue({ ... })`", "`createApp(App).mount()`"],
              ["Root nodes", "Exactly one", "Fragments allowed"],
              ["Component `v-model`", "`value` + `input`, `.sync`", "`modelValue` + `update:modelValue`, multiple"],
              ["Logic reuse", "Mixins", "Composables"],
              ["Event bus", "`$on` / `$emit` on an instance", "Removed; use mitt or a store"],
              ["Filters", "`{{ price | currency }}`", "Removed; use functions"],
              ["Store", "Vuex 3", "Pinia (Vuex 4 still works)"],
              ["Support", "EOL 31 Dec 2023", "Current"]
            ]
          },
          tips: [
            "The **migration build** (`@vue/compat`) runs Vue 2-style code on Vue 3 with warnings, so you can migrate step by step.",
            "Vue 3 dropped IE11 support because Proxy cannot be polyfilled."
          ],
          qa: [
            ["What are the main differences between Vue 2 and Vue 3?", "**Proxy-based reactivity** (no `Vue.set` caveats), the **Composition API** and `<script setup>`, **`createApp`** instead of a global Vue, fragments, Teleport and Suspense, multiple `v-model`s, better **TypeScript**, smaller tree-shakable bundles, and faster rendering via compiler hints. Some APIs were removed: filters, the event bus methods, `.sync`."],
            ["Why couldn't Vue 2 detect `this.items[0] = x` or `this.obj.newKey = 1`?", "Vue 2 made properties reactive by converting **existing keys** into getters/setters with `Object.defineProperty` at init. A new key has no setter, and array indexes were not converted for performance reasons. So you had to use **`Vue.set`** or array methods like `splice`. Vue 3's Proxy intercepts these operations directly."],
            ["How would you migrate a large Vue 2 app?", "Upgrade to **Vue 2.7** first and start writing new code with the Composition API. Replace removed features (filters, event bus, `.sync`) and Vuex with Pinia where practical. Then switch to Vue 3 with the **`@vue/compat`** migration build, fix the warnings one by one, update Vue Router 3 → 4 and libraries, and finally drop the compat build."]
          ]
        },
        {
          id: "vue-vs-react", t: "Vue vs React", level: "basic",
          tldr: "Both are component-based and use a virtual DOM; Vue uses templates plus automatic fine-grained reactivity, React uses JSX plus explicit re-rendering with hooks.",
          points: [
            "**Templates vs JSX**: Vue's HTML-based templates are compiled and optimised; React writes UI in JavaScript with JSX. Vue also supports JSX/render functions.",
            "**Reactivity**: Vue tracks dependencies automatically and mutation is fine (`count.value++`). React relies on **immutable updates** via `setState`, and re-renders the component and its children.",
            "**Hooks vs Composition API**: React hooks re-run on **every render** and need dependency arrays and rules of hooks. Vue's `setup` runs **once**; computed and watchers track deps automatically.",
            "**Batteries**: Vue's core team maintains the router, Pinia, devtools and Vite. React leaves routing and state to the community (React Router, TanStack, Redux, Zustand), with Next.js as the main meta-framework.",
            "React has the larger ecosystem and job market and React Native for mobile. Vue is praised for a gentle learning curve and less boilerplate."
          ],
          table: {
            head: ["Aspect", "Vue 3", "React 19"],
            rows: [
              ["UI syntax", "HTML templates (SFC), JSX optional", "JSX"],
              ["State updates", "Mutable reactive state", "Immutable, `setState` / reducers"],
              ["Re-render scope", "Only components with changed deps", "Component + subtree (unless memoised)"],
              ["Derived data", "`computed` (auto-cached)", "`useMemo` or React Compiler"],
              ["Side effects", "`watch` / `watchEffect` (auto deps)", "`useEffect` (manual deps array)"],
              ["Logic reuse", "Composables, setup runs once", "Custom hooks, run every render"],
              ["Two-way binding", "`v-model`", "Controlled inputs (value + onChange)"],
              ["Styling", "`<style scoped>` built in", "CSS Modules / CSS-in-JS / Tailwind"],
              ["Official router / store", "Vue Router, Pinia", "None (community)"],
              ["Meta-framework", "Nuxt", "Next.js, React Router (Remix)"]
            ]
          },
          tips: [
            "Avoid tribal answers. Say what each does well and pick based on the team, existing code, hiring and ecosystem needs.",
            "Note that Vue's \"setup runs once\" removes whole bug classes like stale closures and missing effect dependencies."
          ],
          qa: [
            ["Vue vs React: what are the key differences?", "Vue uses **templates and automatic dependency tracking**, so you mutate state and only affected components re-render. React uses **JSX and explicit state setters**; a state change re-renders the component subtree, and you optimise with memoisation. Vue ships an official router and store; React relies on the community. React has the bigger ecosystem and React Native."],
            ["How are Vue composables different from React hooks?", "Vue's `setup` and composables run **once per component instance**; reactivity then drives updates, so there are no dependency arrays, stale closures or rules about call order on re-render. React hooks run **on every render**, need dependency arrays for effects and memos, and must be called in the same order every time."],
            ["When would you pick Vue over React for a project?", "When the team values a **gentle learning curve** and conventions, wants an official, integrated stack (Router, Pinia, Vite, Nuxt), works with designers comfortable in HTML templates, or is progressively enhancing an existing server-rendered site. I'd choose React when we need React Native, a specific React-only library, or the team already knows it."]
          ]
        }
      ]
    }
  ]
});

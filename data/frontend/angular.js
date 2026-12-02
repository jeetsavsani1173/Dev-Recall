/* Dev Recall — Angular interview cheat sheet.
   Sources consulted: angular.dev guides and API reference (signals, resource, zoneless,
   change detection, DI, routing, forms, signal forms, SSR/hydration, testing, version
   compatibility), rxjs.dev, and common question lists (GeeksforGeeks, InterviewBit,
   roadmap.sh, popular GitHub Angular interview repos). Written in our own words. Every
   snippet with `out` is executed by tools/check.mjs and must print exactly that output. */
DR.register({
  id: "angular",
  module: "frontend",
  title: "Angular",
  sub: "Components, DI, signals, RxJS, change detection, routing and forms",
  lang: "ts",
  intro: "Angular interviews test whether you understand **how the framework works**, not just its syntax: standalone components, data binding, dependency injection and hierarchical injectors, change detection (OnPush, zone.js, zoneless), signals and RxJS. Expect scenario questions on `switchMap` vs `mergeMap`, memory leaks, guards, lazy loading, typed forms and performance. Content targets modern Angular (v17–v20 features, with notes on v21–v22 defaults). Read the 15-minute revision first, then use **Quiz** mode and answer out loud.",
  quick: [
    "Components are **standalone by default** since v19. They import what their template uses via `imports: [...]`. Apps start with `bootstrapApplication(App, appConfig)` and `provide*()` functions instead of an `AppModule`.",
    "Binding types: interpolation `{{ x }}`, property `[prop]`, event `(event)`, two-way `[(ngModel)]` / `[(value)]` (banana in a box), plus `[attr.x]`, `[class.x]`, `[style.x]`.",
    "Built-in control flow: `@if / @else`, `@for (x of xs; track x.id)` with `@empty`, `@switch`, and `@defer` for lazy chunks. `track` is **required** in `@for`. `*ngIf`/`*ngFor` are deprecated since v20.",
    "Directives: **component** (has a template), **attribute** (changes look/behaviour of a host element, e.g. `ngClass`), **structural** (adds/removes DOM via `<ng-template>`, the `*` syntax).",
    "Pipes are **pure** by default: they re-run only when the input reference (or a primitive value) changes. Impure pipes (`pure: false`, e.g. `async`, `json`) run on every change detection pass.",
    "Communication: parent→child with `input()`, child→parent with `output()`, two-way with `model()`, parent reads child with `viewChild()`, unrelated components share a **service** (signal or Subject).",
    "Lifecycle order: constructor → `ngOnChanges` → `ngOnInit` → `ngDoCheck` → `ngAfterContentInit/Checked` → `ngAfterViewInit/Checked` → `ngOnDestroy`. Use `DestroyRef` and `afterNextRender` in modern code.",
    "DI: `@Injectable({ providedIn: 'root' })` gives a tree-shakable app-wide singleton. `inject()` works only in an **injection context** (constructor, field initialiser, factory). Lookup goes element injectors up the DOM, then environment injectors up to root, then `NullInjectorError`.",
    "Providers: `useClass`, `useValue`, `useFactory`, `useExisting`, plus `multi: true`. Use `InjectionToken` for non-class values like config.",
    "Change detection runs **top-down** through the component tree. **OnPush** skips a subtree unless an input reference changes, an event fires inside it, `markForCheck()` is called (e.g. by `async` pipe) or a read signal changes. OnPush is the default since v22.",
    "zone.js patches async browser APIs to know *when* to run change detection. **Zoneless** (stable v20.2, default for new apps in v21) relies on signals, `markForCheck`, `async` pipe and template events instead.",
    "Signals: `signal()` writable, `computed()` derived, lazy and memoised, `effect()` side effects, `linkedSignal()` writable state that resets when its source changes, `resource()`/`httpResource()` for async data.",
    "RxJS operators: `switchMap` cancels the previous inner (search), `mergeMap` runs all in parallel, `concatMap` queues in order (saves), `exhaustMap` ignores new ones while busy (login button).",
    "Avoid leaks: prefer the `async` pipe or `toSignal()`, else `takeUntilDestroyed()`. `BehaviorSubject` holds a current value, `ReplaySubject(n)` replays n values, `Subject` has no memory.",
    "HttpClient returns **cold** observables: no request until you subscribe. Interceptors are functions `(req, next) => next(req.clone(...))` registered with `provideHttpClient(withInterceptors([...]))`.",
    "Routing: lazy load with `loadComponent` / `loadChildren`, protect with functional guards (`CanActivateFn`, `CanMatchFn`, `CanDeactivateFn`), prefetch data with `ResolveFn`. Forms: template-driven (`ngModel`), reactive (typed `FormGroup`), and signal forms (`form()`, stable v22)."
  ],
  groups: [
    {
      g: "Foundations & templates",
      items: [
        {
          id: "architecture", t: "Architecture, standalone components & NgModules", level: "basic",
          tldr: "An Angular app is a tree of components, wired together by dependency injection, compiled ahead of time into plain JavaScript.",
          points: [
            "Building blocks: **components** (template + class + styles), **directives**, **pipes**, **services** (logic and state, provided through DI) and the **router**.",
            "A **standalone component** declares its own dependencies in `imports`. Since v19, `standalone: true` is the default, so you no longer write it.",
            "**NgModules** group declarations and providers. They still work and many existing apps use them, but new code should be standalone. Mixing is fine: standalone components can import NgModules and vice versa.",
            "The app starts with `bootstrapApplication(AppComponent, appConfig)`. Global setup is done with provider functions like `provideRouter`, `provideHttpClient` and `provideZonelessChangeDetection`.",
            "The **Angular CLI** (`ng new`, `ng generate`, `ng serve`, `ng build`) uses an esbuild/Vite-based builder. Templates are compiled **AOT** (ahead of time) by the Ivy compiler into instructions."
          ],
          table: {
            title: "Standalone vs NgModule",
            head: ["Aspect", "Standalone (modern)", "NgModule (legacy style)"],
            rows: [
              ["Dependencies", "`imports: [...]` on each component", "`declarations` + `imports` on the module"],
              ["Bootstrap", "`bootstrapApplication(App, config)`", "`platformBrowser().bootstrapModule(AppModule)`"],
              ["Global providers", "`provideRouter(...)`, `provideHttpClient()`", "`RouterModule.forRoot(...)`, `HttpClientModule`"],
              ["Lazy loading", "`loadComponent` / `loadChildren` with routes", "`loadChildren` pointing to a module"],
              ["Tree-shaking & clarity", "Better: each file shows what it uses", "A shared module can pull in unused code"]
            ]
          },
          code: [
            {
              title: "main.ts and app.config.ts",
              src: `// main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';

bootstrapApplication(App, appConfig).catch(err => console.error(err));

// app.config.ts
import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch()),
  ],
};`
            },
            {
              title: "A standalone component",
              src: `import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CurrencyPipe } from '@angular/common';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CurrencyPipe],   // what the template uses
  template: \`
    <h1>{{ title() }}</h1>
    <p>Total: {{ total() | currency:'EUR' }}</p>
    <router-outlet />
  \`,
  styles: \`h1 { color: #c3002f; }\`,
})
export class App {
  title = signal('Shop');
  total = signal(42.5);
}`
            }
          ],
          tips: [
            "If a template uses a component, directive or pipe that is not in `imports`, you get a compile error such as “is not a known element”. Add it to `imports`.",
            "`ng update` runs migrations (e.g. to standalone, to control flow, to signal inputs). Mention this when asked how to modernise an old app."
          ],
          qa: [
            ["What is a standalone component and why did Angular move to it?", "A **standalone component** lists its own dependencies in `imports` instead of being declared in an NgModule. It removes a layer of boilerplate, makes each file self-describing, and makes lazy loading and tree-shaking simpler because you can lazy-load a single component.\nSince v19 standalone is the default. NgModules still work and can be mixed in."],
            ["What happens when an Angular app starts?", "`main.ts` calls **`bootstrapApplication`** with the root component and the app config. Angular creates the root **environment injector** from the providers, creates the root component, renders its template, and starts change detection. With zone.js it also sets up the Angular zone; in zoneless apps the scheduler reacts to signals and events."],
            ["What is the difference between AOT and JIT compilation?", "**AOT** (ahead of time) compiles templates into JavaScript instructions during the build. That gives smaller bundles, faster startup and template errors at build time. **JIT** compiles in the browser at runtime. AOT has been the default for a long time; JIT is mainly used in some test setups."]
          ],
          hood: {
            impl: "The Ivy compiler turns each template into a **template function** of DOM-creation and update instructions, stored on the component class as static metadata.",
            diagram: `app.component.ts + template
          │  ngc / Angular compiler (AOT, at build time)
          ▼
┌─────────────────────────────────────────────┐
│ static ɵcmp = defineComponent({             │
│   template(rf, ctx) {                       │
│     if (rf & Create) { elementStart('h1') } │
│     if (rf & Update) { textInterpolate(...)}│
│   }                                         │
│ })                                          │
└─────────────────────────────────────────────┘
          │  bundled by esbuild, tree-shaken
          ▼
 browser: create pass once, update pass on each change detection`,
            points: [
              "The **create** pass builds DOM nodes once. The **update** pass only compares bound values with the previous ones stored in the view and touches the DOM where they differ. There is no virtual DOM.",
              "Because each component carries its own compiled metadata (locality), unused components and pipes can be tree-shaken."
            ]
          }
        },
        {
          id: "templates-binding", t: "Templates & data binding", level: "basic",
          tldr: "Templates are HTML plus bindings: data flows into the DOM with `{{ }}` and `[ ]`, and events flow out with `( )`.",
          points: [
            "**Interpolation** `{{ expr }}` renders text. **Property binding** `[src]=\"url\"` sets a DOM property, not an HTML attribute.",
            "**Event binding** `(click)=\"save($event)\"` calls a method. Key events can be filtered: `(keyup.enter)`.",
            "**Two-way binding** `[(value)]` is sugar for `[value]` + `(valueChange)`. `[(ngModel)]` does the same for form controls (needs `FormsModule`).",
            "Use `[attr.aria-label]` for attributes with no DOM property, `[class.active]=\"isActive\"` and `[style.width.px]=\"w\"` for single classes and styles.",
            "**Template reference variables** `#box` give you the element or component in the template. `@let total = price() * qty();` (v18.1+) declares a local, read-only template variable."
          ],
          table: {
            title: "Binding types",
            head: ["Syntax", "Direction", "Example"],
            rows: [
              ["`{{ expr }}`", "Class → view", "`<p>{{ user().name }}</p>`"],
              ["`[prop]=\"expr\"`", "Class → view", "`<img [src]=\"photoUrl\">`"],
              ["`(event)=\"handler()\"`", "View → class", "`<button (click)=\"save()\">`"],
              ["`[(prop)]=\"field\"`", "Both ways", "`<input [(ngModel)]=\"name\">`"],
              ["`[attr.x]`, `[class.x]`, `[style.x]`", "Class → view", "`<td [attr.colspan]=\"n\">`"]
            ]
          },
          code: {
            title: "Template showing each binding",
            lang: "html",
            src: `<!-- interpolation and property binding -->
<h2>{{ product().name | uppercase }}</h2>
<img [src]="product().imageUrl" [alt]="product().name" />

<!-- class, style and attribute bindings -->
<button [class.active]="selected()" [style.opacity]="inStock() ? 1 : 0.5"
        [attr.aria-pressed]="selected()" (click)="toggle()">
  Select
</button>

<!-- template reference variable and key event filter -->
<input #search (keyup.enter)="find(search.value)" />

<!-- two-way binding (FormsModule) and a local template variable -->
<input [(ngModel)]="qty" type="number" />
@let total = product().price * qty;
<p>Total: {{ total }}</p>`
          },
          tips: [
            "Keep template expressions cheap and side-effect free. They run on every change detection pass, so a method call like `{{ calc() }}` on a non-signal can become expensive. Use a `computed()` signal or a pure pipe.",
            "Angular sanitises values bound to `[innerHTML]`, URLs and styles to prevent XSS. Avoid `bypassSecurityTrust...` unless the content is really trusted."
          ],
          qa: [
            ["What is the difference between property binding and attribute binding?", "**Property binding** `[value]` sets the live DOM property on the element object. **Attribute binding** `[attr.colspan]` sets the HTML attribute. Attributes initialise properties, but after that they can differ (an input's `value` property changes as you type, the attribute does not). Use `attr.` for things with no matching property, like ARIA attributes or `colspan`."],
            ["How does `[(ngModel)]` work?", "It is **banana-in-a-box** sugar: `[ngModel]=\"name\" (ngModelChange)=\"name = $event\"`. Any component can support `[(x)]` by having an input `x` and an output `xChange`, which is exactly what `model()` creates for you."],
            ["Why is calling a method in a template considered a performance smell?", "Template expressions are re-evaluated on **every change detection run**, not only when data changes. A method that filters or sorts a big list runs again and again. Signals (`computed` is memoised) or pure pipes only recompute when their inputs change."]
          ]
        },
        {
          id: "control-flow", t: "Built-in control flow: @if, @for, @switch, @defer", level: "basic",
          tldr: "Block syntax replaces `*ngIf`/`*ngFor`/`ngSwitch`; it needs no imports, type-narrows better and is faster.",
          points: [
            "Introduced in v17 and stable since v18. `NgIf`, `NgFor` and `NgSwitch` are deprecated since v20. Migrate with `ng generate @angular/core:control-flow`.",
            "`@if (user(); as u) { ... } @else if (...) { ... } @else { ... }` — `as` stores the result in a local variable.",
            "`@for (item of items(); track item.id) { ... } @empty { ... }` — `track` is **required**. Implicit variables: `$index`, `$first`, `$last`, `$even`, `$odd`, `$count`.",
            "`@switch (status) { @case ('ok') { ... } @default { ... } }` — no fall-through between cases.",
            "`@defer` lazy-loads its content (and its standalone components, directives and pipes) as a separate chunk. Triggers: `on idle` (default), `viewport`, `interaction`, `hover`, `immediate`, `timer(2s)`, or `when condition`. Optional blocks: `@placeholder`, `@loading`, `@error`, plus `prefetch on ...`."
          ],
          table: {
            title: "@defer triggers",
            head: ["Trigger", "Loads when", "Typical use"],
            rows: [
              ["`on idle` (default)", "Browser is idle (`requestIdleCallback`)", "Non-critical widgets"],
              ["`on viewport`", "Placeholder scrolls into view", "Below-the-fold content, comments"],
              ["`on interaction` / `on hover`", "User clicks/types or hovers the placeholder", "Charts, editors, menus"],
              ["`on timer(3s)` / `on immediate`", "After a delay / right after render", "Ads, low-priority panels"],
              ["`when expr`", "A boolean expression becomes true (one-time)", "Feature flags, tabs"]
            ]
          },
          code: {
            lang: "html",
            src: `@if (user(); as u) {
  <p>Hi {{ u.name }}</p>
} @else {
  <button (click)="login()">Log in</button>
}

<ul>
  @for (todo of todos(); track todo.id; let i = $index, last = $last) {
    <li [class.last]="last">{{ i + 1 }}. {{ todo.title }}</li>
  } @empty {
    <li>Nothing to do</li>
  }
</ul>

@switch (status()) {
  @case ('loading') { <app-spinner /> }
  @case ('error')   { <p>Failed</p> }
  @default          { <app-results /> }
}

@defer (on viewport; prefetch on idle) {
  <app-heavy-chart [data]="sales()" />
} @placeholder (minimum 300ms) {
  <div class="chart-skeleton"></div>
} @loading (after 100ms; minimum 500ms) {
  <app-spinner />
} @error {
  <p>Could not load the chart.</p>
}`
          },
          tips: [
            "A component inside `@defer` is only split into its own chunk if it is **standalone** and is **not used anywhere else** eagerly in the same component (including in TypeScript code like `viewChild`).",
            "Use a stable unique key for `track` (`item.id`). `track $index` re-uses DOM by position and can show stale state after reorders; tracking the whole object breaks when the list is re-fetched with new object references."
          ],
          qa: [
            ["What are the advantages of `@if`/`@for` over `*ngIf`/`*ngFor`?", "They are **built into the compiler**, so no `CommonModule` import is needed. Type narrowing works better (inside `@if (x)` the type of `x` is narrowed), `@else if` and `@empty` are built in, and `@for` forces a `track` expression, which avoids a classic performance bug. The new `@for` diffing is also faster."],
            ["Why is `track` mandatory in `@for`?", "Angular needs a **key** to match old and new items. With a good key it moves, adds or removes only the changed DOM nodes, keeping focus, input state and animations. Without one, a new array would recreate every row. Older `*ngFor` made `trackBy` optional, and many apps forgot it."],
            ["How does `@defer` differ from lazy-loaded routes?", "Lazy routes split code **per page**. `@defer` splits code **inside a template**, for one block, and loads it on a trigger like viewport or interaction. Both create separate JS chunks. During SSR, `@defer` renders the `@placeholder` (unless hydration triggers are used), so the main content should not live in a deferred block."]
          ]
        },
        {
          id: "directives", t: "Directives: attribute, structural & host", level: "mid",
          tldr: "Directives add behaviour to elements. Attribute directives change an existing element; structural directives create or remove DOM from a template.",
          points: [
            "Three kinds: **components** (directives with a template), **attribute directives** (`ngClass`, `ngStyle`, custom `appHighlight`), **structural directives** (`*ngIf`, `*ngFor`, custom `*appIfRole`).",
            "Use the `host` property in `@Directive`/`@Component` metadata for host bindings and listeners. It is preferred over `@HostBinding` / `@HostListener` decorators.",
            "The `*` prefix is sugar: `<div *appIf=\"x\">` becomes `<ng-template [appIf]=\"x\"><div>…</div></ng-template>`. A structural directive gets `TemplateRef` and `ViewContainerRef` and calls `createEmbeddedView` / `clear`.",
            "**hostDirectives** (v15+) composes directives onto a component without the user adding them in the template.",
            "Only **one structural directive per element**. Wrap with `<ng-container>` (renders no DOM) when you need two."
          ],
          code: [
            {
              title: "Attribute directive with signal input and host bindings",
              src: `import { Directive, input } from '@angular/core';

@Directive({
  selector: '[appHighlight]',
  host: {
    '[style.backgroundColor]': 'active ? color() : null',
    '(mouseenter)': 'active = true',
    '(mouseleave)': 'active = false',
  },
})
export class Highlight {
  color = input('yellow', { alias: 'appHighlight' });
  active = false;
}

// usage: <p appHighlight="lightblue">Hover me</p>`
            },
            {
              title: "Structural directive",
              src: `import { Directive, TemplateRef, ViewContainerRef, effect, inject, input } from '@angular/core';
import { AuthService } from './auth.service';

@Directive({ selector: '[appIfRole]' })
export class IfRole {
  private tpl = inject(TemplateRef<unknown>);
  private vcr = inject(ViewContainerRef);
  private auth = inject(AuthService);
  role = input.required<string>({ alias: 'appIfRole' });

  constructor() {
    effect(() => {
      this.vcr.clear();
      if (this.auth.roles().includes(this.role())) {
        this.vcr.createEmbeddedView(this.tpl);
      }
    });
  }
}

// usage: <button *appIfRole="'admin'">Delete</button>`
            }
          ],
          tips: [
            "Do not touch `nativeElement` directly for styling when a host binding works. Direct DOM access breaks SSR and bypasses sanitisation. If you must, use `Renderer2`.",
            "`<ng-container>` is a grouping element that renders nothing; `<ng-template>` is a template that renders nothing until something stamps it out."
          ],
          qa: [
            ["What is the difference between a component and a directive?", "A **component is a directive with a template** (and styles). A plain directive has no view; it attaches behaviour to an existing host element. An element can have only one component but many attribute directives."],
            ["What is the difference between structural and attribute directives?", "**Structural directives** change the DOM layout by creating or destroying embedded views from an `<ng-template>` (`*ngIf`, `*ngFor`). **Attribute directives** change the appearance or behaviour of the element they sit on (`ngClass`, a tooltip). Structural ones use the `*` sugar and you can have only one per element."],
            ["What is the difference between `ng-template`, `ng-container` and `ng-content`?", "**`ng-template`** defines a chunk of template that is not rendered until a directive or `ngTemplateOutlet` creates a view from it. **`ng-container`** is a logical grouping element that renders no DOM node, handy for applying a directive without an extra `div`. **`ng-content`** is a slot where a component projects content passed by its parent."]
          ]
        },
        {
          id: "pipes", t: "Pipes: pure vs impure", level: "basic",
          tldr: "Pipes transform values in templates. Pure pipes recompute only when the input changes; impure pipes recompute on every change detection.",
          points: [
            "Built-ins: `date`, `currency`, `number` (decimal), `percent`, `uppercase`, `lowercase`, `titlecase`, `slice`, `json`, `keyvalue`, `async`. Standalone components must import each pipe they use (or `CommonModule`).",
            "A **pure** pipe (default) is called only when a primitive input changes value or an object input changes **reference**. Angular can cache the result, so pure pipes are cheap.",
            "An **impure** pipe (`pure: false`) runs on every change detection pass, so it notices mutations but can be expensive. `async`, `json` and `keyvalue` are impure.",
            "Pipes can take parameters (`{{ d | date:'short' }}`) and be chained (`{{ name | slice:0:10 | uppercase }}`).",
            "With signals, a `computed()` often replaces a custom pure pipe that only one component uses."
          ],
          table: {
            head: ["", "Pure pipe", "Impure pipe"],
            rows: [
              ["Runs when", "Input value/reference changes", "Every change detection run"],
              ["Sees array `push`?", "No (same reference)", "Yes"],
              ["Instances", "Can be shared", "One instance per usage"],
              ["Cost", "Low", "Can be high"],
              ["Examples", "`date`, `currency`, `uppercase`", "`async`, `json`, `keyvalue`"]
            ]
          },
          code: {
            title: "Custom pure pipe",
            src: `import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'initials' })            // pure: true by default
export class InitialsPipe implements PipeTransform {
  transform(fullName: string, max = 2): string {
    return fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, max)
      .map(part => part[0].toUpperCase())
      .join('');
  }
}

// template: {{ user.name | initials }}  or  {{ user.name | initials:3 }}`
          },
          tips: [
            "A pure `filter` pipe will not update after `items.push(x)`. Replace the array immutably (`items = [...items, x]`) instead of making the pipe impure.",
            "Do not write sorting/filtering pipes as impure for big lists. Compute the filtered list in a `computed()` signal or in the component."
          ],
          qa: [
            ["What is the difference between a pure and an impure pipe?", "A **pure pipe** runs only when its input changes by value (primitives) or by reference (objects), so Angular can skip it most of the time. An **impure pipe** runs on every change detection cycle, so it sees in-place mutations but costs more. Pipes are pure by default; set `pure: false` to make one impure."],
            ["Why is the `async` pipe impure?", "Its input (the Observable) usually stays the same reference while the **emitted value changes**. The pipe must be checked every cycle to return the latest value. It also subscribes on first use, calls `markForCheck()` when a new value arrives, and unsubscribes when the view is destroyed."],
            ["My pure pipe does not update after I add an item to the array. Why?", "Because `push` mutates the array but keeps the **same reference**, and a pure pipe only re-runs when the reference changes. Create a new array (`[...items, item]`) or use a signal and `update(list => [...list, item])`."]
          ]
        }
      ]
    },
    {
      g: "Components in depth",
      items: [
        {
          id: "component-communication", t: "Component communication: inputs, outputs, queries & services", level: "basic",
          tldr: "Data goes down through inputs, events go up through outputs, and shared state lives in services.",
          points: [
            "**Signal inputs**: `name = input<string>()`, `id = input.required<number>()`, with `transform` and `alias` options. Read them as signals: `this.id()`. They are read-only inside the child.",
            "**Outputs**: `saved = output<Item>()`, then `this.saved.emit(item)`. The parent listens with `(saved)=\"onSaved($event)\"`.",
            "**`model()`** creates a writable input plus a `nameChange` output, so the parent can use `[(name)]`.",
            "**Queries**: `viewChild(Child)` / `viewChildren` find things in the component's own template; `contentChild` / `contentChildren` find projected content. The signal versions return signals.",
            "**Content projection** with `<ng-content select=\"[header]\" />` lets the parent pass markup into slots.",
            "Siblings or distant components share a **service** holding signals or a `BehaviorSubject`."
          ],
          table: {
            title: "Which mechanism to use",
            head: ["Need", "Use", "Legacy equivalent"],
            rows: [
              ["Parent → child data", "`input()` / `input.required()`", "`@Input()`"],
              ["Child → parent event", "`output()`", "`@Output() x = new EventEmitter()`"],
              ["Two-way binding", "`model()`", "`@Input() x` + `@Output() xChange`"],
              ["Parent calls child API", "`viewChild(Child)`", "`@ViewChild(Child)`"],
              ["Unrelated components", "Shared service with signals/Subjects", "Same"],
              ["Pass markup into a component", "`<ng-content>`", "Same"]
            ]
          },
          code: {
            src: `import { Component, computed, input, model, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-rating',
  template: \`
    @for (star of stars(); track star) {
      <button (click)="value.set(star)" [disabled]="readonly()">
        {{ star <= value() ? '★' : '☆' }}
      </button>
    }
  \`,
})
export class Rating {
  max = input(5);
  readonly = input(false, { transform: (v: boolean | string) => v === '' || v === true });
  value = model(0);                       // enables [(value)] in the parent
  stars = computed(() => Array.from({ length: this.max() }, (_, i) => i + 1));
}

@Component({
  selector: 'app-review',
  imports: [Rating],
  template: \`
    <app-rating [(value)]="score" [max]="10" />
    <button (click)="submit()">Send</button>
  \`,
})
export class Review {
  score = 0;
  submitted = output<number>();
  rating = viewChild.required(Rating);   // Signal<Rating>

  submit() {
    this.submitted.emit(this.score);
    console.log('max stars', this.rating().max());
  }
}`
          },
          tips: [
            "`viewChild` results are only available after the view is created. With decorator queries, the value is ready in `ngAfterViewInit` (or `ngOnInit` with `{ static: true }`). Signal queries are simply signals you read when needed.",
            "Do not mutate an object received through an input. The parent owns it; emit an event and let the parent update it."
          ],
          qa: [
            ["How do components communicate in Angular?", "Parent to child with **inputs**, child to parent with **outputs**, two-way with **`model()`**, parent to child methods with **`viewChild`**, and between unrelated components through a **shared service** (signals or Subjects). Router params and state are another channel between pages."],
            ["What are signal inputs and why use them over `@Input()`?", "`input()` returns a read-only **signal**. You can derive values with `computed()` instead of using `ngOnChanges` or setters, `input.required()` is checked at compile time, and they work naturally with OnPush and zoneless change detection. They are stable since v19."],
            ["What is the difference between `viewChild` and `contentChild`?", "**`viewChild`** queries elements in the component's own template. **`contentChild`** queries elements that the parent projected into the component through `<ng-content>`. View children are ready after view init; content children after content init."],
            ["What is content projection?", "Passing markup from the parent into a slot inside a child, using **`<ng-content>`**. Multi-slot projection uses `select` with a CSS selector, like `<ng-content select=\"[card-title]\" />`. Projected content belongs to the parent: it is created and change-checked as part of the parent's view."]
          ]
        },
        {
          id: "lifecycle-hooks", t: "Lifecycle hooks", level: "basic",
          tldr: "Angular calls hooks at fixed points: when inputs change, after init, after content and view are ready, on every check, and before destroy.",
          points: [
            "`constructor`: for DI and field setup only; inputs are not set yet.",
            "`ngOnChanges(changes)`: before `ngOnInit` and whenever an input reference changes. Gives a `SimpleChanges` map with `previousValue`, `currentValue`, `firstChange`.",
            "`ngOnInit`: once, after the first `ngOnChanges`. Classic place to start loading data based on inputs.",
            "`ngDoCheck`, `ngAfterContentChecked`, `ngAfterViewChecked`: run on **every** check, so keep them tiny.",
            "`ngAfterViewInit`: the component's view and child views exist; decorator `@ViewChild` queries are set.",
            "`ngOnDestroy` or **`inject(DestroyRef).onDestroy(fn)`**: clean up timers and subscriptions. `afterNextRender` / `afterEveryRender` run code after the DOM is rendered, only in the browser."
          ],
          table: {
            title: "Order on first render",
            head: ["#", "Hook", "Runs"],
            rows: [
              ["1", "`constructor`", "Once (DI time)"],
              ["2", "`ngOnChanges`", "When inputs change (first time before init)"],
              ["3", "`ngOnInit`", "Once"],
              ["4", "`ngDoCheck`", "Every change detection"],
              ["5", "`ngAfterContentInit` → `ngAfterContentChecked`", "Once → every check"],
              ["6", "`ngAfterViewInit` → `ngAfterViewChecked`", "Once → every check"],
              ["7", "`ngOnDestroy`", "Once, before removal"]
            ]
          },
          code: {
            src: `import { Component, DestroyRef, ElementRef, OnInit, afterNextRender, inject, input } from '@angular/core';

@Component({ selector: 'app-clock', template: '<canvas #c></canvas>' })
export class Clock implements OnInit {
  timezone = input('UTC');
  private host = inject(ElementRef);

  constructor() {
    // runs once after the first render, only in the browser (safe for SSR)
    afterNextRender(() => {
      const canvas = this.host.nativeElement.querySelector('canvas');
      canvas.width = canvas.parentElement.clientWidth;
    });

    const id = setInterval(() => this.tick(), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));   // no ngOnDestroy needed
  }

  ngOnInit() {
    console.log('inputs are ready:', this.timezone());
  }

  private tick() { /* draw */ }
}`
          },
          tips: [
            "Changing a bound value inside `ngAfterViewInit` causes `ExpressionChangedAfterItHasBeenCheckedError` in dev mode. Move the logic earlier, use signals, or defer the change.",
            "`ngOnChanges` only fires on **reference** changes of inputs coming from a template binding. Mutating an object input does not trigger it."
          ],
          qa: [
            ["Difference between the constructor and `ngOnInit`?", "The **constructor** is a TypeScript feature used by DI; inputs are not available there yet. **`ngOnInit`** is an Angular hook called once after the first input values are set. Put dependency setup in the constructor (or field `inject()` calls) and input-dependent initialisation in `ngOnInit`. With signal inputs, much of this becomes `computed()` instead."],
            ["What is `ExpressionChangedAfterItHasBeenCheckedError`?", "In dev mode Angular runs a **second check** after each change detection pass to verify that bindings did not change. If a hook like `ngAfterViewInit` changes a value already rendered in the parent, the check fails. It points to a **unidirectional data flow** violation. Fixes: compute the value earlier, use a signal, or move the state to the right owner."],
            ["How do you clean up in modern Angular?", "Use `inject(DestroyRef).onDestroy(...)` or **`takeUntilDestroyed()`** for RxJS. Both can be set up in the constructor, keep setup and cleanup together, and also work in services and directives. `ngOnDestroy` still works."]
          ]
        }
      ]
    },
    {
      g: "Dependency injection & change detection",
      items: [
        {
          id: "dependency-injection", t: "Dependency injection, providers & hierarchical injectors", level: "mid",
          tldr: "Classes ask for dependencies with `inject()`; injectors create and cache them, searching up a tree of element and environment injectors.",
          points: [
            "A **provider** tells an injector how to create a value for a **token**: `useClass`, `useValue`, `useFactory` (with `deps` or `inject()` inside), `useExisting` (alias). `multi: true` collects many values under one token.",
            "`@Injectable({ providedIn: 'root' })` registers a **tree-shakable singleton** in the root injector. If nobody injects it, it is dropped from the bundle.",
            "Two hierarchies: **element injectors** (from `providers` / `viewProviders` on components and directives) and **environment injectors** (root, platform, and those created for lazy routes with `providers`).",
            "Resolution: start at the requesting element, walk up the **element** tree, then the **environment** tree, then throw `NullInjectorError`. Modify with `inject(T, { optional, self, skipSelf, host })`.",
            "`inject()` only works in an **injection context**: constructor, field initialisers, provider factories, guards/resolvers/interceptors, or inside `runInInjectionContext`.",
            "Use an `InjectionToken<T>` for non-class values (config objects, strings, functions)."
          ],
          table: {
            title: "Where to provide a service",
            head: ["Where", "Scope / lifetime", "Use for"],
            rows: [
              ["`providedIn: 'root'`", "One instance for the whole app", "Most services, stores, API clients"],
              ["Route `providers: [...]`", "One per lazy route's environment injector", "Feature-only state"],
              ["Component `providers`", "New instance per component instance, shared with its children", "Per-widget state (e.g. a form wizard store)"],
              ["Component `viewProviders`", "Like `providers`, but hidden from projected content", "Internal helpers"],
              ["`bootstrapApplication` providers", "App-wide (environment)", "Router, HttpClient, global config tokens"]
            ]
          },
          code: [
            {
              title: "Providers, tokens and inject()",
              src: `import { Component, Injectable, InjectionToken, inject } from '@angular/core';

export interface AppConfig { apiUrl: string; retries: number }
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG');

@Injectable({ providedIn: 'root' })
export class Logger { log(msg: string) { console.log(msg); } }

export abstract class Storage { abstract get(key: string): string | null }
export class LocalStorage extends Storage { get(k: string) { return localStorage.getItem(k); } }

// app.config.ts providers
export const providers = [
  { provide: APP_CONFIG, useValue: { apiUrl: '/api', retries: 2 } },
  { provide: Storage, useClass: LocalStorage },
  { provide: 'clock', useFactory: () => () => Date.now() },
];

@Component({
  selector: 'app-cart',
  template: '...',
  providers: [CartStore],              // a fresh CartStore per <app-cart>
})
export class Cart {
  private config = inject(APP_CONFIG);
  private store = inject(CartStore);
  private audit = inject(AuditService, { optional: true });   // null if not provided
  private parentCart = inject(Cart, { skipSelf: true, optional: true });
}

@Injectable() export class CartStore { items: string[] = []; }
@Injectable() export class AuditService {}`
            },
            {
              title: "Hierarchical lookup, simulated in plain TypeScript",
              src: `class InjectionToken<T> { constructor(public desc: string, public _t?: T) {} }
type Ctor<T> = new () => T;
type Token<T> = InjectionToken<T> | Ctor<T>;
interface Provider { provide: Token<unknown>; useValue?: unknown; useFactory?: () => unknown }

class Injector {
  private cache = new Map<Token<unknown>, unknown>();
  constructor(private providers: Provider[], private parent: Injector | null = null) {}

  get<T>(token: Token<T>): T {
    if (this.cache.has(token)) return this.cache.get(token) as T;
    const p = this.providers.find(x => x.provide === token);
    if (!p) {
      if (this.parent) return this.parent.get(token);          // walk up the tree
      const name = token instanceof InjectionToken ? token.desc : token.name;
      throw new Error('NullInjectorError: No provider for ' + name + '!');
    }
    const value = 'useValue' in p ? p.useValue
      : p.useFactory ? p.useFactory()
      : new (token as Ctor<T>)();
    this.cache.set(token, value);                              // one instance per injector
    return value as T;
  }
}

let created = 0;
class Logger {}
class Counter { n = 0; id = ++created; }
const API_URL = new InjectionToken<string>('API_URL');

const root = new Injector([{ provide: Logger }, { provide: API_URL, useValue: '/api' }]);
const cardA = new Injector([{ provide: Counter }], root);   // like component providers
const cardB = new Injector([{ provide: Counter }], root);

cardA.get(Counter).n += 2;
cardB.get(Counter).n += 1;
console.log(cardA.get(Counter).n, cardB.get(Counter).n, 'instances:', created);
console.log('same Logger?', cardA.get(Logger) === cardB.get(Logger));
console.log(cardB.get(API_URL));
try { root.get(Counter); } catch (e) { console.log((e as Error).message); }`,
              out: `2 1 instances: 2
same Logger? true
/api
NullInjectorError: No provider for Counter!`
            }
          ],
          tips: [
            "Providing a `providedIn: 'root'` service again in a component's `providers` creates a **second instance** for that subtree. This is a common source of “my state is not shared” bugs.",
            "Lazy routes with `providers` get their own environment injector, so a service listed there is a separate instance from a root one.",
            "`inject()` called inside `setTimeout`, a subscribe callback or an async method throws `NG0203` because you are outside the injection context."
          ],
          qa: [
            ["What is dependency injection and why does Angular use it?", "**DI** means a class declares what it needs and the framework supplies it, instead of the class creating its dependencies. It makes code **loosely coupled and testable** (swap a real service for a fake in tests), and lets Angular control lifetimes (singleton vs per-component)."],
            ["Explain hierarchical injectors.", "Angular has a tree of **element injectors** that mirrors the component tree and a tree of **environment injectors** (root, lazy routes, platform). When a class calls `inject(X)`, Angular checks the current element's injector, then its parents up to the root component, then the environment injectors up to root and platform. The first provider found wins. If none, `NullInjectorError` (unless `optional`). This lets you **scope** a service to a subtree."],
            ["Difference between `useClass`, `useValue`, `useFactory` and `useExisting`?", "**useClass** creates a new instance of a given class for the token. **useValue** returns a fixed value (config). **useFactory** calls a function, useful when creation depends on other services or runtime conditions. **useExisting** makes the token an alias to another token, so both return the same instance."],
            ["`inject()` vs constructor injection?", "Both use the same injector. **`inject()`** works in field initialisers and functions (guards, interceptors, resolvers), plays well with inheritance (no `super(...)` argument lists) and is the style used in current docs. It must run in an injection context. Constructor injection is still valid."],
            ["What does `multi: true` do?", "It lets several providers add values to the **same token**, which then resolves to an array. Examples: form `NG_VALIDATORS`, the legacy `HTTP_INTERCEPTORS`, and app initialisers. Without `multi`, the last provider would replace earlier ones."]
          ],
          hood: {
            impl: "Each component node has an **element injector** stored in the view data; the root component's element injector falls back to the application's **environment injector** chain.",
            diagram: `      ┌────────────────────┐
      │ Platform injector  │  (shared by apps on the page)
      └─────────▲──────────┘
      ┌─────────┴──────────┐
      │ Root env injector  │  providedIn:'root', bootstrap providers
      └─────────▲──────────┘
      ┌─────────┴──────────┐
      │ Lazy route env inj │  route providers (only for lazy routes)
      └─────────▲──────────┘
                │ 2) then walk environment injectors
 ┌──────────────┴───────────────────────────────┐
 │ <app-root>       element injector            │
 │   └ <app-cart>   providers: [CartStore]      │
 │       └ <app-line> inject(CartStore) ──┐     │
 └────────────────────────────────────────┼─────┘
             1) walk element injectors up ┘
   not found anywhere → NullInjectorError (or null if optional)`,
            points: [
              "Element-injector lookup is fast because Angular uses **bloom filters** on each node to skip injectors that cannot contain the token.",
              "`viewProviders` are visible to the component's own view but **not** to content projected into it, which is useful for library internals."
            ]
          }
        },
        {
          id: "change-detection", t: "Change detection: Default/Eager vs OnPush, zone.js & zoneless", level: "mid",
          tldr: "Change detection walks the component tree and updates bindings that changed; OnPush and signals let Angular skip most of the tree.",
          points: [
            "Angular checks components **top-down** from the root, comparing each binding with its previous value and updating the DOM where it changed. Data flows one way during a check.",
            "**Eager** (called `Default` before v22) checks the component every time change detection runs. **OnPush** checks it only when an input changes (`Object.is`), an event is handled inside it, it is marked with `markForCheck()` (the `async` pipe does this), or a signal read in its template changes.",
            "**zone.js** monkey-patches async APIs (events, timers, promises, XHR). When a task finishes inside the Angular zone, `ApplicationRef.tick()` runs change detection for the whole app. `NgZone.runOutsideAngular` avoids that for noisy work.",
            "**Zoneless** (`provideZonelessChangeDetection()`, stable v20.2; default for new apps in v21) removes zone.js. Angular schedules change detection only on real notifications: signal updates, `markForCheck`, `async` pipe, template/host listeners, `setInput`.",
            "Version notes: OnPush became the **default strategy in v22**, and `ChangeDetectionStrategy.Default` is deprecated in favour of `Eager`.",
            "With signals Angular can refresh only the components whose templates read the changed signal, not their ancestors."
          ],
          table: {
            title: "Eager vs OnPush",
            head: ["Trigger", "Eager (Default)", "OnPush"],
            rows: [
              ["Any change detection run", "Checked", "Skipped unless dirty"],
              ["New input reference", "Checked", "Checked"],
              ["Input object mutated in place", "Checked (sees it)", "Not checked"],
              ["DOM event inside component", "Checked", "Checked (and its ancestors marked)"],
              ["Signal read in template changes", "Checked", "Checked"],
              ["`async` pipe emits", "Checked", "Checked (`markForCheck`)"],
              ["`setTimeout` updates a plain field", "Checked (with zone.js)", "Not checked"]
            ]
          },
          code: [
            {
              title: "OnPush component, zoneless-friendly",
              src: `import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, input, signal } from '@angular/core';

@Component({
  selector: 'app-user-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: \`
    <h3>{{ user().name }}</h3>
    <p>Seen {{ seconds() }}s ago · legacy {{ legacy }}</p>
  \`,
})
export class UserCard {
  user = input.required<{ name: string }>();
  seconds = signal(0);
  legacy = 0;
  private cdr = inject(ChangeDetectorRef);

  constructor() {
    setInterval(() => this.seconds.update(s => s + 1), 1000); // signal → view refreshes
    setInterval(() => {
      this.legacy++;              // plain field: OnPush/zoneless will NOT notice...
      this.cdr.markForCheck();    // ...unless you mark the view dirty
    }, 1000);
  }
}`
            },
            {
              title: "Why mutation does not trigger OnPush",
              src: `// OnPush compares inputs with Object.is (a reference check for objects)
const items = [1, 2, 3];
const previous = items;

items.push(4);                                   // mutate in place
console.log('mutated -> changed?', !Object.is(previous, items));

const next = [...items, 5];                      // new reference
console.log('replaced -> changed?', !Object.is(previous, next));
console.log(previous.length, next.length);`,
              out: `mutated -> changed? false
replaced -> changed? true
4 5`
            }
          ],
          tips: [
            "Use immutable updates (`[...list, x]`, `{ ...obj, k: v }`) or signals with OnPush. In-place mutation is the classic “view does not update” bug.",
            "`detectChanges()` checks this component and its children **now**, synchronously. `markForCheck()` only marks it and its ancestors dirty for the next run. Prefer `markForCheck()`.",
            "When migrating to zoneless, code that sets plain fields in `setTimeout`, promises or third-party callbacks needs signals or `markForCheck()`."
          ],
          qa: [
            ["How does change detection work in Angular?", "After something async happens (with zone.js) or a notification arrives (zoneless), Angular runs **`ApplicationRef.tick()`**. It walks the component tree **top-down**, evaluates every template binding, compares it with the stored previous value, and updates only the DOM that changed. There is no virtual DOM. In dev mode a second pass checks that nothing changed during the first pass."],
            ["What does OnPush do and when does an OnPush component get checked?", "**OnPush** tells Angular to skip the component and its subtree unless it is marked dirty. It is marked dirty when: an input gets a **new reference** from the template, an **event** is handled in it or its children, `markForCheck()` is called (the `async` pipe does this), or a **signal** read in its template changes. It is a big performance win for large trees."],
            ["What is zone.js and why is Angular moving away from it?", "**zone.js** patches browser async APIs so Angular knows when any async task finishes and can run change detection. It is convenient but runs checks far more often than needed, adds bundle size and startup cost, makes stack traces harder to read, and cannot patch native `async/await`. **Zoneless** uses explicit signals and notifications instead; it is stable since v20.2 and the default for new apps since v21."],
            ["`markForCheck()` vs `detectChanges()` vs `detach()`?", "**`markForCheck()`** marks the view and its ancestors dirty so they are checked on the next run. **`detectChanges()`** runs change detection for this view and its children immediately. **`detach()`** removes the view from the tree so it is never checked automatically; you call `detectChanges()` manually (useful for very hot widgets)."],
            ["What is `NgZone.runOutsideAngular` used for?", "To run high-frequency work (scroll/mousemove listeners, animation loops, polling) **without triggering change detection** on every event in a zone.js app. When you actually need to update the UI, call `ngZone.run(...)` or update a signal."]
          ],
          hood: {
            impl: "Each view has flags (Dirty, CheckAlways, RefreshView). `tick()` refreshes views from the root, skipping OnPush views that are not dirty; signals mark only consumer views for refresh.",
            diagram: `      trigger: event / markForCheck / signal set / zone task done
                              │
                              ▼
                   ApplicationRef.tick()
                              │ top-down
                 ┌────────────┴────────────┐
           ┌─────▼─────┐             ┌─────▼─────┐
           │ Header    │ Eager       │ Main      │ OnPush, not dirty
           │ checked   │             │ SKIPPED   │ (whole subtree)
           └─────┬─────┘             └─────┬─────┘
           ┌─────▼─────┐             ┌─────▼─────┐
           │ Search    │             │ List      │ reads a signal that
           │ checked   │             │ refreshed │ changed → only this
           └───────────┘             └───────────┘ view is refreshed`,
            points: [
              "A signal read in a template registers the component's view as a **reactive consumer**. Setting the signal marks that view for refresh and schedules change detection, without dirtying every ancestor.",
              "In zone.js apps, `NgZone.onMicrotaskEmpty` is what triggers `tick()`. In zoneless apps a scheduler batches notifications and runs `tick()` once."
            ]
          }
        }
      ]
    },
    {
      g: "Reactivity: signals & RxJS",
      items: [
        {
          id: "signals", t: "Signals: signal, computed, effect, linkedSignal", level: "mid",
          tldr: "Signals are reactive values that track who reads them, so Angular knows exactly what to update when they change.",
          points: [
            "`signal(v)` is writable: read with `count()`, write with `set(v)` or `update(fn)`. Use `asReadonly()` to expose it read-only from a service.",
            "`computed(() => ...)` is **derived, lazy and memoised**: it runs on first read, caches the value and recomputes only when a signal it read changes. Dependencies are tracked dynamically.",
            "`effect(() => ...)` runs side effects (logging, `localStorage`, manual DOM, sync with non-signal APIs) when its signals change. It runs asynchronously during change detection, needs an injection context, and is cleaned up with its owner. Do not use it to copy one signal into another.",
            "`linkedSignal(() => source())` (stable v20) is writable state that **resets** when its source changes, e.g. a selected item that falls back to the first option when the list changes.",
            "`untracked(() => ...)` reads signals without creating a dependency. Signals use `Object.is` equality by default; pass `{ equal }` to customise.",
            "Interop: `toSignal(obs$)` subscribes and exposes the latest value; `toObservable(sig)` turns a signal into an Observable."
          ],
          table: {
            title: "Signals vs RxJS",
            head: ["", "Signals", "RxJS Observables"],
            rows: [
              ["Has a current value", "Always (synchronous read)", "Only `BehaviorSubject`/`ReplaySubject`"],
              ["Best for", "UI state and derived state", "Events over time, async streams, cancellation"],
              ["Subscription", "Automatic dependency tracking", "Manual `subscribe` / `async` pipe"],
              ["Time operators", "None", "`debounceTime`, `switchMap`, `retry`, ..."],
              ["Change detection", "Fine-grained, zoneless-ready", "Needs `async` pipe / `markForCheck`"]
            ]
          },
          code: [
            {
              title: "Signals in a service and a component",
              src: `import { Component, Injectable, computed, effect, linkedSignal, signal } from '@angular/core';

interface Item { id: number; name: string; price: number }

@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly _items = signal<Item[]>([]);
  readonly items = this._items.asReadonly();
  readonly total = computed(() => this._items().reduce((s, i) => s + i.price, 0));

  add(item: Item) { this._items.update(list => [...list, item]); }   // immutable update
}

@Component({ selector: 'app-shipping', template: '...' })
export class Shipping {
  options = signal(['Ground', 'Air', 'Sea']);
  selected = linkedSignal(() => this.options()[0]);   // resets when options change

  constructor() {
    effect(() => localStorage.setItem('shipping', this.selected()));
  }
}`
            },
            {
              title: "How dependency tracking works (tiny re-implementation)",
              src: `type Watcher = () => void;
let current: Watcher | null = null;                  // who is reading right now

function signal<T>(initial: T) {
  let value = initial;
  const watchers = new Set<Watcher>();
  const read = () => { if (current) watchers.add(current); return value; };
  const set = (next: T) => {
    if (Object.is(next, value)) return;              // same value → nobody notified
    value = next;
    for (const w of [...watchers]) w();
  };
  return Object.assign(read, { set });
}

function computed<T>(fn: () => T) {
  let value!: T;
  let stale = true;
  const watchers = new Set<Watcher>();
  const markStale: Watcher = () => {
    if (stale) return;
    stale = true;
    for (const w of [...watchers]) w();              // push "dirty", pull value later
  };
  return () => {
    if (current) watchers.add(current);
    if (stale) {
      const prev = current; current = markStale;
      try { value = fn(); } finally { current = prev; }
      stale = false;
    }
    return value;
  };
}

function effect(fn: () => void) {                    // Angular schedules effects; ours is sync
  const run: Watcher = () => {
    const prev = current; current = run;
    try { fn(); } finally { current = prev; }
  };
  run();
}

const first = signal('Ada');
const last = signal('Lovelace');
let runs = 0;
const full = computed(() => { runs++; return first() + ' ' + last(); });

console.log('runs before any read:', runs);          // computed is lazy
effect(() => console.log('effect:', full()));
console.log(full(), '| runs:', runs);                // memoised
first.set('Grace');
first.set('Grace');                                  // no change, no work
console.log('runs after updates:', runs);`,
              out: `runs before any read: 0
effect: Ada Lovelace
Ada Lovelace | runs: 1
effect: Grace Lovelace
runs after updates: 2`
            }
          ],
          tips: [
            "Do not set signals inside `computed()`; it must be pure. Avoid `effect()` for deriving state: use `computed()` or `linkedSignal()` instead.",
            "Signals compare with `Object.is`. `set(sameArray)` after `push` does not notify. Use `update(list => [...list, x])`.",
            "Reading a signal inside a callback that runs later (e.g. `setTimeout`) does not track it. Tracking only happens during the synchronous run of `computed`/`effect`/templates."
          ],
          qa: [
            ["What are signals and why did Angular add them?", "A **signal** is a wrapper around a value that notifies consumers when it changes. Because Angular knows exactly which templates and computeds read which signals, it can do **fine-grained change detection**, drop the dependency on zone.js, and replace many `ngOnChanges`/RxJS patterns for local state with simpler synchronous code."],
            ["Difference between `computed()` and `effect()`?", "**`computed()`** derives a new read-only value from other signals. It is pure, lazy and memoised. **`effect()`** performs side effects when signals change and returns nothing. Rule: if you want a value, use `computed`; if you want to *do* something outside the signal graph (log, save, call a DOM API), use `effect`."],
            ["What is `linkedSignal` and when would you use it?", "**`linkedSignal`** is a writable signal whose value is recomputed from a source whenever the source changes, but which the user can also `set` in between. Example: a selected tab or shipping option that defaults to the first item and resets when the list changes. Before it existed people used an `effect` to copy values, which is error-prone."],
            ["Signals or RxJS — which should I use?", "Use **signals for state**: values the UI shows and values derived from them. Use **RxJS for events and async flows over time**: debouncing input, cancelling HTTP calls with `switchMap`, websockets, retries. Bridge them with `toSignal` and `toObservable`. They complement each other."]
          ],
          hood: {
            impl: "Signals form a dependency graph of **producers** and **consumers**. Writes push a cheap “maybe dirty” notification; values are pulled and recomputed lazily, checking version numbers to skip unchanged branches.",
            diagram: `  producers               computed (lazy)          consumers
┌────────────┐
│ first  v3  ├──┐       ┌──────────────┐       ┌───────────────────┐
└────────────┘  ├──────►│ fullName  v2 ├──────►│ template of Card  │
┌────────────┐  │       └──────┬───────┘       └───────────────────┘
│ last   v1  ├──┘              │               ┌───────────────────┐
└────────────┘                 └──────────────►│ effect(save)      │
                                               └───────────────────┘
 set() → bump version → push "dirty" to consumers → on read, pull:
 recompute only if a dependency's version changed`,
            points: [
              "This **push-pull** model is glitch-free: a consumer never sees a mix of old and new values within one update.",
              "Dependencies are re-collected on each run, so a computed that reads `a()` only in one branch of an `if` depends on `a` only while that branch is taken."
            ]
          }
        },
        {
          id: "resource-interop", t: "Async signals: resource, httpResource & RxJS interop", level: "adv",
          tldr: "`resource()` turns async loading into signals (value, status, error); `toSignal`/`toObservable` connect signals with RxJS.",
          points: [
            "`resource({ params, loader })`: `params` is a reactive computation; whenever it changes, `loader({ params, abortSignal, previous })` runs. If `params` returns `undefined`, the loader does not run and the status is `'idle'`.",
            "A resource exposes signals: `value()`, `status()`, `error()`, `isLoading()`, and `hasValue()` (a type guard). It is writable locally (`set`/`update`) and has `reload()`.",
            "When params change during a load, the previous load is **aborted**, giving `switchMap`-like behaviour for free.",
            "`httpResource(() => '/api/users/' + id())` wraps `HttpClient` (so interceptors run). `rxResource({ params, stream })` uses an Observable-returning `stream`.",
            "`resource`, `httpResource`, `rxResource` were experimental in v19–v21 and are **stable since v22**. Use them for reads; do mutations (POST/PUT) with `HttpClient` directly.",
            "`toSignal(obs$, { initialValue })` subscribes immediately and unsubscribes on destroy. `toObservable(sig)` emits from an effect, so values arrive asynchronously."
          ],
          code: {
            src: `import { Component, computed, input, resource } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { inject } from '@angular/core';

interface User { id: string; name: string }

@Component({
  selector: 'app-user',
  template: \`
    @if (user.isLoading()) { <p>Loading…</p> }
    @else if (user.error()) { <p>Error</p> <button (click)="user.reload()">Retry</button> }
    @else if (user.hasValue()) { <h2>{{ user.value().name }}</h2> }
  \`,
})
export class UserPage {
  id = input.required<string>();                 // from route via withComponentInputBinding

  // HttpClient-based, interceptors apply, re-fetches when id() changes
  user = httpResource<User>(() => '/api/users/' + this.id());

  // generic async loader with cancellation
  posts = resource({
    params: () => ({ id: this.id() }),
    loader: ({ params, abortSignal }) =>
      fetch('/api/users/' + params.id + '/posts', { signal: abortSignal }).then(r => r.json()),
  });

  // RxJS → signal
  private route = inject(ActivatedRoute);
  tab = toSignal(this.route.queryParamMap, { requireSync: true });
  tabName = computed(() => this.tab().get('tab') ?? 'overview');
}`
          },
          tips: [
            "Reading `value()` of a resource in error state throws. Guard with `hasValue()` or check `error()` first.",
            "`toSignal` must be called in an injection context, and creates **one subscription per call**. Call it once and share the signal, not inside a getter."
          ],
          qa: [
            ["What problem does `resource()` solve?", "Signals are synchronous, but data loading is async. **`resource`** connects them: it re-runs a loader when its reactive params change, **cancels** stale requests, and exposes `value`, `status`, `error` and `isLoading` as signals. That removes hand-written loading flags and `switchMap` boilerplate in components."],
            ["`httpResource` vs `HttpClient.get` + `toSignal`?", "**`httpResource`** is reactive: it re-fetches whenever the signals in its URL/request function change and gives status signals. `toSignal(http.get(...))` makes **one request** at creation time and never re-runs. For parameterised reads, `httpResource` is simpler. For writes, call `HttpClient` methods directly."],
            ["How does `toSignal` handle the period before the Observable emits?", "The signal is `undefined` until the first emission unless you pass **`initialValue`**. If the source emits synchronously on subscribe (like a `BehaviorSubject`), use **`requireSync: true`** to get a non-undefined type. Errors from the Observable are thrown when the signal is read."]
          ]
        },
        {
          id: "rxjs-essentials", t: "RxJS essentials: Observables, Subjects & unsubscribing", level: "mid",
          tldr: "Observables are lazy streams of many values; Subjects multicast; leaks are avoided with the async pipe, `toSignal` or `takeUntilDestroyed`.",
          points: [
            "An **Observable** is lazy: nothing runs until `subscribe`. It can emit 0..n values, then complete or error, and can be **cancelled** by unsubscribing.",
            "A **Promise** is eager (the executor runs immediately), resolves once, is always async and cannot be cancelled.",
            "**Cold** Observables start a new producer per subscriber (e.g. `HttpClient` calls: two subscribes = two requests). **Hot** ones share one producer (DOM events, Subjects). `share()` / `shareReplay({ bufferSize: 1, refCount: true })` make cold sources shared.",
            "Common operators: `map`, `filter`, `tap`, `debounceTime`, `distinctUntilChanged`, `catchError`, `retry`, `combineLatest`, `forkJoin`, `startWith`, `takeUntil`.",
            "Unsubscribe strategies: **`async` pipe** (best in templates), **`toSignal`**, **`takeUntilDestroyed()`**, `take(1)` / `first()` for one value, or `takeUntil(destroy$)` in old code.",
            "Finite sources (`HttpClient`, `of`, `from`) complete on their own; infinite ones (`interval`, `valueChanges`, router events, store selects) **must** be unsubscribed."
          ],
          table: {
            title: "Subject types",
            head: ["Type", "Initial value?", "New subscriber gets", "Typical use"],
            rows: [
              ["`Subject`", "No", "Only future values", "Event bus, triggers"],
              ["`BehaviorSubject`", "Yes (required)", "Current value, then future", "State in a service (`.value` readable)"],
              ["`ReplaySubject(n)`", "No", "Last n values, then future", "Caching recent events"],
              ["`AsyncSubject`", "No", "Only the last value, on complete", "One-off async result"]
            ]
          },
          code: [
            {
              title: "Lazy Observable vs eager Promise (mini implementation)",
              src: `interface Observer<T> { next(v: T): void; complete(): void }

class MiniObservable<T> {
  constructor(private producer: (o: Observer<T>) => () => void) {}
  subscribe(o: Observer<T>) {
    const teardown = this.producer(o);         // producer runs per subscriber (cold)
    return { unsubscribe: teardown };
  }
}

const promise = new Promise<number>(resolve => {
  console.log('promise executor runs immediately');
  resolve(1);
});

const numbers$ = new MiniObservable<number>(o => {
  console.log('producer runs on subscribe');
  o.next(1);
  o.next(2);
  o.complete();
  return () => console.log('teardown');
});

console.log('--- nothing subscribed yet');
const sub = numbers$.subscribe({
  next: v => console.log('observable value', v),
  complete: () => console.log('observable complete'),
});
sub.unsubscribe();
promise.then(v => console.log('promise value', v));   // always async (microtask)`,
              out: `promise executor runs immediately
--- nothing subscribed yet
producer runs on subscribe
observable value 1
observable value 2
observable complete
teardown
promise value 1`
            },
            {
              title: "Typeahead with safe unsubscription",
              src: `import { Component, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { catchError, debounceTime, distinctUntilChanged, filter, of, switchMap } from 'rxjs';

@Component({
  selector: 'app-search',
  imports: [ReactiveFormsModule],
  template: \`
    <input [formControl]="query" />
    @for (r of results(); track r.id) { <p>{{ r.name }}</p> }
  \`,
})
export class Search {
  private http = inject(HttpClient);
  query = new FormControl('', { nonNullable: true });

  results = toSignal(
    this.query.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      filter(q => q.length > 1),
      switchMap(q =>                     // cancels the previous request
        this.http.get<{ id: number; name: string }[]>('/api/search', { params: { q } })
          .pipe(catchError(() => of([])))),   // keep the stream alive on error
    ),
    { initialValue: [] },                // toSignal unsubscribes on destroy
  );

  constructor() {
    this.query.statusChanges
      .pipe(takeUntilDestroyed())       // alternative when you need subscribe()
      .subscribe(s => console.log(s));
  }
}`
            }
          ],
          tips: [
            "Put `catchError` **inside** the `switchMap` for per-request errors. If it is on the outer stream, the first error completes the whole stream and the search stops working.",
            "`takeUntilDestroyed()` without arguments must be called in an injection context. Elsewhere pass a `DestroyRef`: `takeUntilDestroyed(this.destroyRef)`.",
            "Avoid nested `subscribe` calls. Use a flattening operator instead."
          ],
          qa: [
            ["Observable vs Promise?", "A **Promise** is eager, gives exactly one value, is always async and cannot be cancelled. An **Observable** is lazy (runs on subscribe), can emit many values over time, can be sync or async, can be **cancelled** by unsubscribing and has a rich operator library. Angular uses Observables for HTTP, router events and form value changes."],
            ["Subject vs BehaviorSubject vs ReplaySubject?", "A **Subject** is both an Observable and an Observer, and multicasts to current subscribers only. A **BehaviorSubject** needs an initial value, always holds the current one (`.value`) and gives it immediately to new subscribers, which makes it good for state. A **ReplaySubject(n)** replays the last n values to late subscribers but has no initial value."],
            ["How do you avoid memory leaks with subscriptions?", "Prefer not subscribing manually: use the **`async` pipe** or **`toSignal`**, which clean up automatically. When you must subscribe, use **`takeUntilDestroyed()`**, or `take(1)` for single values. Infinite streams like `interval`, `valueChanges` or store selectors leak and keep running callbacks if you forget."],
            ["What is the difference between hot and cold Observables?", "A **cold** Observable creates its producer for each subscriber, so each gets its own execution (HTTP request, timer). A **hot** Observable has a producer that exists independently and is shared (DOM events, a Subject). `shareReplay(1)` turns a cold HTTP call into a shared, cached one."],
            ["`combineLatest` vs `forkJoin` vs `zip`?", "**`forkJoin`** waits for all sources to **complete** and emits their last values once, like `Promise.all` (good for parallel HTTP). **`combineLatest`** emits whenever any source emits, after each has emitted at least once (good for filters + data). **`zip`** pairs values by index."]
          ]
        },
        {
          id: "flattening-operators", t: "switchMap vs mergeMap vs concatMap vs exhaustMap", level: "adv",
          tldr: "All four map each outer value to an inner Observable; they differ in what they do when a new value arrives while an inner one is still running.",
          points: [
            "**`switchMap`**: unsubscribe from (cancel) the previous inner and switch to the new one. Only the latest matters.",
            "**`mergeMap`** (alias `flatMap`): run all inners concurrently; results arrive in completion order. Optional concurrency limit argument.",
            "**`concatMap`**: queue inners and run them one after another in order. Nothing is lost or reordered.",
            "**`exhaustMap`**: ignore new outer values while an inner is running. The first one wins.",
            "These replace nested `subscribe` calls and give you cancellation and ordering control."
          ],
          table: {
            head: ["Operator", "New value while busy", "Order", "Classic use case"],
            rows: [
              ["`switchMap`", "Cancel previous, start new", "Latest only", "Typeahead search, route param → load data"],
              ["`mergeMap`", "Start in parallel", "Completion order", "Independent parallel writes, upload many files"],
              ["`concatMap`", "Queue it", "Strict input order", "Sequential saves, ordered updates"],
              ["`exhaustMap`", "Ignore it", "First wins", "Login/submit button, refresh token"]
            ]
          },
          code: {
            title: "Simulating the four strategies (clicks at 0/20/40 ms; requests take 100/20/30 ms)",
            src: `type Strategy = 'mergeMap' | 'concatMap' | 'switchMap' | 'exhaustMap';
const arrivals = [0, 20, 40];        // when outer values (e.g. clicks) arrive
const durations = [100, 20, 30];     // how long each inner request takes

function simulate(strategy: Strategy): Promise<string> {
  return new Promise(resolve => {
    const done: string[] = [];
    const queue: number[] = [];
    let busy = false;
    let latest = -1;

    const startInner = (i: number) => {
      busy = true;
      setTimeout(() => {
        // switchMap would have cancelled every inner except the latest one
        if (strategy !== 'switchMap' || i === latest) done.push('r' + (i + 1));
        busy = false;
        if (strategy === 'concatMap' && queue.length) startInner(queue.shift()!);
      }, durations[i]);
    };

    arrivals.forEach((t, i) => setTimeout(() => {
      latest = i;
      if (strategy === 'exhaustMap' && busy) return;                      // ignore
      if (strategy === 'concatMap' && busy) { queue.push(i); return; }    // wait
      startInner(i);                                                      // merge/switch
    }, t));

    setTimeout(() => resolve(strategy.padEnd(10) + ' -> ' + done.join(' ')), 300);
  });
}

(async () => {
  const all: Strategy[] = ['mergeMap', 'concatMap', 'switchMap', 'exhaustMap'];
  for (const s of all) console.log(await simulate(s));
})();`,
            out: `mergeMap   -> r2 r3 r1
concatMap  -> r1 r2 r3
switchMap  -> r3
exhaustMap -> r1`
          },
          tips: [
            "Do not use `switchMap` for writes (POST/PUT/DELETE): cancelling an in-flight request on the client does not undo it on the server, and you lose the response. Use `concatMap` or `mergeMap`.",
            "Unbounded `mergeMap` can flood a server. Pass a concurrency limit: `mergeMap(fn, 3)`."
          ],
          qa: [
            ["Explain `switchMap`, `mergeMap`, `concatMap` and `exhaustMap`.", "All are **higher-order mapping operators** that subscribe to an inner Observable per outer value. **switchMap** cancels the previous inner (latest wins). **mergeMap** runs all concurrently. **concatMap** queues them in order. **exhaustMap** ignores new values until the current inner completes."],
            ["Which operator for a search box, and why?", "**`switchMap`**, combined with `debounceTime` and `distinctUntilChanged`. When the user types again, the old HTTP request is cancelled, so a slow, stale response can never overwrite newer results (no race condition)."],
            ["Which operator for a 'Save' button that users double-click?", "**`exhaustMap`** if extra clicks should be ignored while a save is in progress. If every click must be saved in order (e.g. an edit log), use **`concatMap`**. Never `switchMap`, because it could cancel the first save's response handling."]
          ]
        }
      ]
    },
    {
      g: "HTTP, routing & forms",
      items: [
        {
          id: "httpclient-interceptors", t: "HttpClient & interceptors", level: "mid",
          tldr: "`HttpClient` returns typed, cold Observables; functional interceptors form a chain that can modify requests and responses.",
          points: [
            "Set up with `provideHttpClient(withInterceptors([...]), withFetch())`. `withFetch()` uses the Fetch API and is recommended for SSR.",
            "`http.get<User[]>(url, { params, headers })` returns a **cold** Observable: no request until subscribe; each subscribe sends a new request. It emits once and completes.",
            "**Interceptors** are functions `HttpInterceptorFn = (req, next) => Observable<HttpEvent>`. Requests are **immutable**, so modify with `req.clone({ setHeaders: {...} })`.",
            "Interceptors run in the order listed for requests, and in reverse for responses. They can use `inject()`.",
            "Uses: auth headers, base URL, global error handling, retry, loading spinners, caching, logging. Class interceptors still work via `withInterceptorsFromDi()`.",
            "Pass per-request metadata with `HttpContext` and `HttpContextToken` (e.g. skip the auth header for public calls)."
          ],
          code: {
            src: `import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, retry, throwError } from 'rxjs';
import { AuthService } from './auth.service';

export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SKIP_AUTH)) return next(req);
  const token = inject(AuthService).token();
  const authReq = token ? req.clone({ setHeaders: { Authorization: 'Bearer ' + token } }) : req;
  return next(authReq);
};

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  return next(req).pipe(
    retry({ count: 2, delay: 500 }),            // only safe for idempotent requests
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) router.navigate(['/login']);
      return throwError(() => err);
    }),
  );
};

// app.config.ts
// provideHttpClient(withFetch(), withInterceptors([authInterceptor, errorInterceptor]))

// service
// this.http.get<User[]>('/api/users', { params: { page: 2 } })
// this.http.get('/api/public', { context: new HttpContext().set(SKIP_AUTH, true) })`
          },
          tips: [
            "Two `subscribe` calls (or two `async` pipes) on the same HTTP Observable send **two requests**. Share with `shareReplay(1)` or store the result in a signal.",
            "Retrying non-idempotent requests (POST) can create duplicates. Restrict `retry` to GET or check `req.method`."
          ],
          qa: [
            ["What is an HTTP interceptor and what would you use it for?", "An **interceptor** sits between `HttpClient` and the backend. Every request passes through the chain, and every response comes back through it in reverse. Common uses: attaching auth tokens, adding a base URL, global error handling and redirects on 401, retries, loading indicators, caching and logging."],
            ["Why do you need `req.clone()` in an interceptor?", "`HttpRequest` objects are **immutable**, so the same request can be safely retried or replayed by other interceptors. You create a modified copy with `req.clone({ setHeaders, url, body })` and pass that to `next`."],
            ["How would you implement token refresh on 401?", "In an error interceptor, on a 401 call the refresh endpoint once (guard concurrent refreshes with a shared Observable or a flag plus a `BehaviorSubject`/signal), then **retry the original request** with the new token using `switchMap`. Exclude the refresh call itself from the interceptor (with `HttpContext`) to avoid loops. If refresh fails, log out."]
          ]
        },
        {
          id: "routing", t: "Routing: lazy loading, guards & resolvers", level: "mid",
          tldr: "Routes map URLs to components; lazy loading splits bundles per route, guards decide if navigation may happen, and resolvers load data first.",
          points: [
            "`provideRouter(routes, withComponentInputBinding(), withPreloading(PreloadAllModules))`. `<router-outlet />` shows the matched component, `routerLink` navigates.",
            "Lazy loading: `loadComponent: () => import('./admin').then(m => m.Admin)` or `loadChildren: () => import('./admin.routes')` (a default export works too).",
            "**Functional guards**: `CanActivateFn`, `CanActivateChildFn`, `CanDeactivateFn` (unsaved changes), `CanMatchFn` (can this route even match? also stops the lazy chunk download). Return `boolean`, `UrlTree`, `RedirectCommand`, or an Observable/Promise of those.",
            "**Resolvers** (`ResolveFn<T>`) fetch data before activation; the result appears in `route.data` or as an input with component input binding.",
            "`withComponentInputBinding()` binds path params, query params and resolved data straight to component inputs.",
            "Route-level `providers` create an environment injector for that route subtree."
          ],
          table: {
            title: "Guard types",
            head: ["Guard", "Question it answers", "Example"],
            rows: [
              ["`canMatch`", "Should this route config be used at all?", "Feature flags, role-based alternative routes"],
              ["`canActivate`", "May the user enter this route?", "Auth check"],
              ["`canActivateChild`", "May the user enter children of this route?", "Admin section"],
              ["`canDeactivate`", "May the user leave?", "Unsaved form changes"],
              ["`resolve` (not a guard)", "What data must be ready first?", "Load product before showing page"]
            ]
          },
          code: {
            src: `import { inject } from '@angular/core';
import { CanActivateFn, CanDeactivateFn, ResolveFn, Router, Routes } from '@angular/router';
import { AuthService } from './auth.service';
import { ProductApi, Product } from './product.api';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  return auth.isLoggedIn()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const unsavedGuard: CanDeactivateFn<{ dirty: () => boolean }> =
  component => !component.dirty() || confirm('Discard changes?');

export const productResolver: ResolveFn<Product> =
  route => inject(ProductApi).get(route.paramMap.get('id')!);

export const routes: Routes = [
  { path: '', loadComponent: () => import('./home').then(m => m.Home) },
  {
    path: 'products/:id',
    loadComponent: () => import('./product-page').then(m => m.ProductPage),
    resolve: { product: productResolver },   // becomes input product() with input binding
  },
  {
    path: 'admin',
    canMatch: [() => inject(AuthService).isAdmin()],
    loadChildren: () => import('./admin/admin.routes'),
    providers: [/* admin-only services */],
  },
  { path: 'settings', canActivate: [authGuard], canDeactivate: [unsavedGuard],
    loadComponent: () => import('./settings').then(m => m.Settings) },
  { path: '**', loadComponent: () => import('./not-found').then(m => m.NotFound) },
];`
          },
          tips: [
            "Route order matters: the router uses the **first match**, so put the `**` wildcard last and specific paths before generic ones.",
            "Guards are a UX feature, not security. Always enforce authorisation on the server too.",
            "Resolvers block navigation until data arrives; for slow APIs prefer navigating immediately and showing a skeleton (e.g. with `httpResource`)."
          ],
          qa: [
            ["How does lazy loading work in Angular?", "The route uses `loadComponent` or `loadChildren` with a dynamic `import()`. The bundler emits a **separate chunk**, and the router downloads it the first time the route is visited. That shrinks the initial bundle. Preloading strategies (e.g. `PreloadAllModules`) can fetch lazy chunks in the background after startup."],
            ["Difference between `canActivate` and `canMatch`?", "**`canActivate`** runs after the route has matched and decides whether to activate it. The lazy code is already downloaded. **`canMatch`** runs during matching; if it returns false, the router **tries the next route** with the same path, and the lazy chunk is never loaded. Use `canMatch` to hide a whole feature or to show different components for the same URL by role."],
            ["What is a resolver and what is the downside?", "A **resolver** loads data before the route activates, so the component starts with data. The downside is that **navigation waits** for the request; the user sees nothing happen. Many teams now navigate first and load in the component with a loading state."],
            ["How do you read route parameters in a component?", "Either inject **`ActivatedRoute`** and use `paramMap` (an Observable, because the same component instance can be reused for a new id), or enable **`withComponentInputBinding()`** and declare `id = input<string>()`, which is updated automatically. A snapshot (`route.snapshot.paramMap`) is fine only if the component is not reused for different params."]
          ]
        },
        {
          id: "forms", t: "Forms: template-driven, reactive (typed) & signal forms", level: "basic",
          tldr: "Template-driven forms keep the model in the template with `ngModel`; reactive forms build an explicit, typed model in code; signal forms build on a signal model.",
          points: [
            "**Template-driven** (`FormsModule`): `[(ngModel)]` + `name`, validation through attributes (`required`, `minlength`). Simple, but the model is implicit and async.",
            "**Reactive** (`ReactiveFormsModule`): `FormControl`, `FormGroup`, `FormArray`, built in TypeScript, synchronous access, `valueChanges` Observable, easier to unit test.",
            "**Typed forms** (v14+): `new FormControl('')` is `FormControl<string | null>` because `reset()` sets `null`. Use `nonNullable: true` or `inject(NonNullableFormBuilder)` to get `string`.",
            "Validators: `Validators.required`, `email`, `minLength`, `pattern`; custom sync `ValidatorFn` returns `ValidationErrors | null`; async validators return an Observable/Promise and run after sync ones pass. Cross-field validators go on the group.",
            "Control state: `valid/invalid`, `pristine/dirty`, `touched/untouched`, `pending`. `value` excludes disabled controls; `getRawValue()` includes them.",
            "**Signal forms** (`@angular/forms/signals`, experimental v21, stable v22): `form(modelSignal, schema)` returns a field tree; bind with `[formField]`."
          ],
          table: {
            head: ["", "Template-driven", "Reactive", "Signal forms"],
            rows: [
              ["Model lives in", "Template (`ngModel`)", "Component (`FormGroup`)", "A `signal()` you own"],
              ["Data flow", "Async", "Sync", "Sync, signal-based"],
              ["Validation", "Directives/attributes", "Validator functions", "Schema functions"],
              ["Typing", "Weak", "Strong (typed forms)", "Strong (from the model)"],
              ["Best for", "Small, simple forms", "Complex, dynamic forms", "New signal-first apps"]
            ]
          },
          code: [
            {
              title: "Typed reactive form with a custom and a cross-field validator",
              src: `import { Component, inject } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule,
         ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

const noSpaces: ValidatorFn = (c: AbstractControl): ValidationErrors | null =>
  /\\s/.test(c.value ?? '') ? { noSpaces: true } : null;

const passwordsMatch: ValidatorFn = (g: AbstractControl): ValidationErrors | null =>
  g.get('password')?.value === g.get('confirm')?.value ? null : { mismatch: true };

@Component({
  selector: 'app-signup',
  imports: [ReactiveFormsModule],
  template: \`
    <form [formGroup]="form" (ngSubmit)="submit()">
      <input formControlName="username" />
      @if (form.controls.username.hasError('noSpaces')) { <small>No spaces</small> }
      <input formControlName="password" type="password" />
      <input formControlName="confirm" type="password" />
      @if (form.hasError('mismatch')) { <small>Passwords differ</small> }
      <button [disabled]="form.invalid">Sign up</button>
    </form>
  \`,
})
export class Signup {
  private fb = inject(NonNullableFormBuilder);
  form = this.fb.group({
    username: ['', [Validators.required, noSpaces]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: [''],
  }, { validators: passwordsMatch });

  submit() {
    const value = this.form.getRawValue();   // { username: string; password: string; confirm: string }
    console.log(value.username);
  }
}`
            },
            {
              title: "Signal forms (v21+, stable in v22)",
              src: `import { Component, signal } from '@angular/core';
import { form, FormField, required, email } from '@angular/forms/signals';

@Component({
  selector: 'app-login',
  imports: [FormField],
  template: \`
    <input type="email" [formField]="loginForm.email" />
    <input type="password" [formField]="loginForm.password" />
    <button [disabled]="loginForm().invalid()">Log in</button>
  \`,
})
export class Login {
  model = signal({ email: '', password: '' });
  loginForm = form(this.model, p => {
    required(p.email);
    email(p.email);
    required(p.password);
  });
}`
            }
          ],
          tips: [
            "Show errors only after interaction: `control.invalid && (control.touched || submitted)`.",
            "`setValue` needs every field of a group; `patchValue` updates only the ones you pass.",
            "Do not mix `ngModel` and `formControlName` on the same element; it is deprecated and confusing."
          ],
          qa: [
            ["Template-driven vs reactive forms?", "**Template-driven** forms define the form in the template with `ngModel` and directives. They are quick for simple forms, but the model is implicit and updates asynchronously. **Reactive** forms define the model in TypeScript (`FormGroup`, `FormControl`). They are explicit, synchronous, strongly typed and easier to test, and they suit dynamic or complex forms."],
            ["How do you write a custom validator, and a cross-field one?", "A **validator** is a function `(control) => ValidationErrors | null`. Return `null` when valid, or an object like `{ noSpaces: true }`. For **cross-field** checks (password confirmation, date ranges), put the validator on the `FormGroup` so it can read several controls. Async validators return an Observable or Promise and are good for checks like \"username taken\"."],
            ["Why is a typed `FormControl('')` of type `string | null`?", "Because **`reset()` sets the value to `null`** by default. Pass `{ nonNullable: true }` or use `NonNullableFormBuilder`; then `reset()` returns to the initial value and the type is plain `string`."],
            ["What are signal forms?", "**Signal forms** build a form around a `signal` that holds your data model. `form(model, schema)` returns a field tree; each field exposes signals like `value()`, `valid()`, `touched()` and errors. Inputs bind with `[formField]`, and validation is declared in a schema function (`required`, `email`, ...). They were experimental in v21 and are stable since v22; reactive forms remain fully supported."]
          ]
        }
      ]
    },
    {
      g: "Performance, SSR, testing & comparison",
      items: [
        {
          id: "performance", t: "Performance optimisation", level: "adv",
          tldr: "Do less work per change detection, render less DOM, and ship less JavaScript up front.",
          points: [
            "**Change detection**: OnPush everywhere, signals for state, zoneless, no heavy method calls in templates, pure pipes or `computed()` for derived values.",
            "**Lists**: a good `track` key in `@for` (or `trackBy` with `*ngFor`), virtual scrolling (`cdk-virtual-scroll-viewport`) for long lists, pagination.",
            "**Bundles**: lazy routes, `@defer` blocks, tree-shakable `providedIn: 'root'` services, avoid importing whole libraries, keep an eye on `angular.json` **budgets** and use `source-map-explorer`.",
            "**Loading**: SSR + hydration (incremental hydration with `@defer (hydrate on ...)`), `NgOptimizedImage` (`ngSrc`, `priority` for the LCP image, lazy by default), preloading strategies.",
            "**Runtime**: debounce noisy streams, run noisy listeners outside Angular (zone.js apps), unsubscribe from long-lived streams, `shareReplay` repeated HTTP calls.",
            "Measure first: **Angular DevTools** profiler (change detection timing per component), Chrome Performance panel, Lighthouse/Core Web Vitals."
          ],
          table: {
            title: "Symptom → fix",
            head: ["Symptom", "Likely cause", "Fix"],
            rows: [
              ["Typing in one input lags the page", "Whole tree checked on each keystroke", "OnPush + signals, zoneless"],
              ["Big list re-renders fully", "Missing/poor `track` key", "`track item.id`, virtual scroll"],
              ["Slow first load", "Large main bundle", "Lazy routes, `@defer`, budgets"],
              ["Poor LCP", "Hero image loads late", "`NgOptimizedImage` with `priority`, SSR"],
              ["Memory grows over time", "Unclosed subscriptions/timers", "`async` pipe, `takeUntilDestroyed`, `DestroyRef`"]
            ]
          },
          code: {
            lang: "html",
            src: `<!-- LCP image: preloaded with high priority; others lazy by default -->
<img ngSrc="/hero.webp" width="1200" height="600" priority />

<!-- keyed list rendering: only changed rows touch the DOM -->
@for (row of rows(); track row.id) {
  <app-row [row]="row" />
}

<!-- long list: render only visible rows -->
<cdk-virtual-scroll-viewport itemSize="48" class="viewport">
  <div *cdkVirtualFor="let user of users; trackBy: trackById">{{ user.name }}</div>
</cdk-virtual-scroll-viewport>

<!-- heavy, below-the-fold widget in its own chunk -->
@defer (on viewport) {
  <app-reviews [productId]="id()" />
} @placeholder {
  <div style="height: 400px"></div>
}`
          },
          tips: [
            "Give `@placeholder` a fixed size, otherwise content jumps when the deferred block loads (layout shift, bad CLS).",
            "OnPush with mutable data looks like a bug (\"UI not updating\"). Adopt immutable updates or signals at the same time."
          ],
          qa: [
            ["How would you improve the performance of a slow Angular app?", "First **measure** with Angular DevTools and the browser profiler to see if the problem is load time or runtime. For **runtime**: OnPush and signals, fix `track` keys, remove expensive template calls, virtual scroll long lists, debounce events, consider zoneless. For **load time**: lazy routes, `@defer`, check bundle budgets and heavy dependencies, SSR with hydration, `NgOptimizedImage`, preloading."],
            ["What is `trackBy` / `track` and why does it matter?", "It gives each list item a **stable identity**. When the array changes, Angular matches old and new items by that key and only creates, moves or removes the DOM nodes that changed. Without it, replacing the array (common after an HTTP refresh) can destroy and recreate every row, losing focus and costing time."],
            ["How do you find which component is causing slow change detection?", "Use the **Angular DevTools profiler**: record an interaction and it shows each change detection cycle and the time spent per component. Look for components checked too often (candidates for OnPush/signals) or with expensive bindings. The Chrome Performance panel shows long tasks and scripting time."]
          ]
        },
        {
          id: "ssr-hydration", t: "SSR, prerendering & hydration", level: "adv",
          tldr: "The server renders HTML for fast first paint and SEO; hydration then reuses that DOM in the browser instead of re-rendering it.",
          points: [
            "Add with `ng new --ssr` or `ng add @angular/ssr`. Server routes choose a render mode per route: `RenderMode.Server` (SSR per request), `RenderMode.Prerender` (SSG at build time) or `RenderMode.Client` (CSR).",
            "**Hydration** (`provideClientHydration()`) lets the client attach to the server DOM instead of destroying and re-creating it. This avoids flicker and improves LCP/CLS.",
            "`withEventReplay()` records user clicks made before the app has hydrated and replays them afterwards.",
            "**Incremental hydration**: `@defer (hydrate on viewport | interaction | idle | hover | immediate | timer)` or `hydrate never` keeps parts server-rendered but not hydrated until needed. Since v22 it is on by default with `provideClientHydration()` (before that, `withIncrementalHydration()`).",
            "`HttpClient` responses made on the server are cached into the page (**transfer cache**) and reused on the client, so data is not fetched twice.",
            "Server code has no `window`, `document` or `localStorage`. Use `afterNextRender`, `isPlatformBrowser(inject(PLATFORM_ID))`, or inject `DOCUMENT`."
          ],
          table: {
            head: ["Mode", "HTML generated", "Good for", "Trade-off"],
            rows: [
              ["CSR", "In the browser", "Dashboards behind login", "Slow first paint, weak SEO"],
              ["SSR", "On the server per request", "Dynamic, SEO-relevant pages", "Server cost, TTFB"],
              ["Prerender (SSG)", "At build time", "Marketing pages, docs, blogs", "Stale until next build"],
              ["SSR + incremental hydration", "Server, hydrated on demand", "Content-heavy pages", "More concepts to manage"]
            ]
          },
          code: {
            src: `// app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideHttpClient, withFetch } from '@angular/common/http';

export const appConfig: ApplicationConfig = {
  providers: [
    provideClientHydration(withEventReplay()),
    provideHttpClient(withFetch()),
  ],
};

// app.routes.server.ts
import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'products/:id', renderMode: RenderMode.Server },
  { path: 'account/**', renderMode: RenderMode.Client },
  { path: '**', renderMode: RenderMode.Server },
];

// template: server-render the comments, hydrate only when scrolled into view
// @defer (hydrate on viewport) { <app-comments /> }`
          },
          tips: [
            "**Hydration mismatch** errors come from DOM that differs between server and client: direct DOM manipulation, invalid HTML nesting (e.g. `<div>` inside `<p>`), or browser-only values (dates, random IDs) rendered on the server. `ngSkipHydration` is an escape hatch, not a fix.",
            "Do not start timers or `interval` in constructors during SSR. The server waits for the app to become stable, and an endless timer can delay or block the render."
          ],
          qa: [
            ["What is hydration and why does it matter?", "**Hydration** is the client-side step that takes server-rendered HTML and makes it interactive by attaching Angular's views and listeners to the **existing DOM nodes**. Without it, Angular would throw away the server DOM and render again, causing flicker and wasted work. With it you keep the fast first paint and avoid layout shifts."],
            ["What is incremental hydration?", "It builds on `@defer`: a block is rendered on the server but its JavaScript is not downloaded or hydrated until a **hydrate trigger** fires (viewport, interaction, idle, etc.), or never. The page looks complete immediately, but less JS runs up front, which improves interactivity metrics."],
            ["Name common SSR pitfalls.", "Using browser globals (`window`, `localStorage`) in code that runs on the server; **hydration mismatches** from manual DOM changes or non-deterministic values; double fetching data (fixed by the HttpClient transfer cache); and long-running timers that keep the app from becoming stable."]
          ],
          hood: {
            impl: "During SSR Angular serialises a compact description of each component's DOM structure (`ngh` annotations) into the HTML; the client uses it to locate and claim existing nodes instead of creating new ones.",
            diagram: `SERVER                                   BROWSER
┌──────────────────────────┐            ┌─────────────────────────────┐
│ render App to HTML       │  HTML +    │ 1. paint HTML immediately   │
│ + ngh hydration info     ├──────────► │ 2. download main JS         │
│ + transfer cache (HTTP)  │  JSON      │ 3. hydrate: match views to  │
└──────────────────────────┘            │    existing DOM, add events │
                                        │ 4. replay early clicks      │
                                        │ 5. @defer (hydrate on ...)  │
                                        │    blocks hydrate later     │
                                        └─────────────────────────────┘`,
            points: [
              "Because hydration matches by structure, the client's first render must produce the **same DOM** as the server, or Angular reports a mismatch.",
              "Transfer cache entries are keyed by request, so the client's first `GET` for the same URL is served from the embedded JSON instead of the network."
            ]
          }
        },
        {
          id: "testing", t: "Testing Angular apps", level: "mid",
          tldr: "Unit-test services as plain classes, test components with TestBed (or component harnesses), mock HTTP with HttpTestingController, and cover flows with E2E tests.",
          points: [
            "New CLI projects (v21+) use **Vitest** with jsdom for `ng test`; Karma/Jasmine is still supported and common in existing apps. Jest is used by many teams too.",
            "**TestBed** creates a testing module: `TestBed.configureTestingModule({ imports: [MyComponent], providers: [...] })`, then `TestBed.createComponent`.",
            "`fixture.detectChanges()` (or `await fixture.whenStable()` in zoneless tests) renders; query with `fixture.nativeElement` or `debugElement.query(By.css(...))`. `fixture.componentRef.setInput('x', v)` sets inputs.",
            "Mock dependencies with `{ provide: Api, useValue: fakeApi }`. For HTTP use `provideHttpClient()` + `provideHttpClientTesting()` and `HttpTestingController` (`expectOne`, `flush`, `verify`).",
            "Async: `fakeAsync` + `tick()` (needs zone.js), or real async with `await`. Prefer testing behaviour through the DOM over private methods.",
            "**E2E**: Playwright or Cypress (Protractor is gone). CDK **component harnesses** give stable APIs for testing Material components."
          ],
          code: {
            src: `import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UserList } from './user-list';
import { UserApi } from './user-api';

describe('UserList', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UserList],                                  // standalone component
      providers: [UserApi, provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());                           // no unexpected requests

  it('renders users from the API', async () => {
    const fixture = TestBed.createComponent(UserList);
    fixture.componentRef.setInput('team', 'core');
    fixture.detectChanges();

    const req = http.expectOne('/api/teams/core/users');
    expect(req.request.method).toBe('GET');
    req.flush([{ id: 1, name: 'Ada' }]);

    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('Ada');
  });
});`
          },
          tips: [
            "Register `provideHttpClient()` **before** `provideHttpClientTesting()`; the testing provider overrides the backend.",
            "Do not test framework internals (that `ngOnInit` was called). Test what the user sees and what the component sends out (outputs, HTTP calls)."
          ],
          qa: [
            ["How do you test a component that depends on a service?", "Configure **TestBed** with the component in `imports` and replace the service with a fake: `{ provide: UserService, useValue: { load: () => of(users) } }` (or a spy). Create the component, trigger change detection, then assert on the rendered DOM and on calls made to the fake."],
            ["How do you test HTTP calls?", "Provide `provideHttpClient()` and **`provideHttpClientTesting()`**, inject `HttpTestingController`, run the code under test, then `expectOne(url)` to grab the pending request, assert method/body/headers, and `flush(data)` to respond. Call `verify()` in `afterEach` to make sure nothing unexpected was requested."],
            ["What changed in Angular testing recently?", "Since v21 new projects use **Vitest** by default instead of Karma, running in Node with jsdom (or a real browser via a provider). Zoneless apps test with `await fixture.whenStable()` instead of relying on zone-based auto detection, and `componentRef.setInput` is the way to set signal inputs."]
          ]
        },
        {
          id: "angular-vs-react", t: "Angular vs React", level: "adv",
          tldr: "Angular is a full, opinionated framework with DI, routing, forms and HTTP built in; React is a UI library that you combine with ecosystem choices.",
          points: [
            "**Scope**: Angular ships a router, forms, HttpClient, DI, i18n, animations, testing setup and a CLI. React covers rendering; routing, data fetching and forms come from libraries or meta-frameworks like Next.js.",
            "**Rendering model**: Angular compiles templates to update instructions and checks bindings (with signals, at fine grain). React re-runs component functions and diffs a virtual DOM.",
            "**State**: Angular uses services + signals/RxJS shared through DI. React uses hooks, context and external stores (Redux, Zustand, TanStack Query).",
            "**Language & templates**: Angular is TypeScript-first with HTML templates and decorators. React uses JSX/TSX; TypeScript is optional but common.",
            "**Choice**: Angular fits large teams that want consistency and batteries included. React fits teams that want flexibility and a huge ecosystem."
          ],
          table: {
            title: "Side by side",
            head: ["Aspect", "Angular", "React"],
            rows: [
              ["Type", "Full framework", "UI library"],
              ["Templates", "HTML templates + compiler, `@if`/`@for`", "JSX/TSX, plain JS expressions"],
              ["Reactivity", "Signals + change detection (OnPush/zoneless)", "State setters trigger re-render, VDOM diff"],
              ["Data binding", "One-way + opt-in two-way (`[( )]`, `model()`)", "One-way only"],
              ["Dependency injection", "Built-in hierarchical injectors", "None (context/props instead)"],
              ["Async", "RxJS built in, `resource()`", "Promises, `useEffect`, libraries"],
              ["Routing / forms / HTTP", "Official packages", "Community libs (React Router, React Hook Form, fetch/axios)"],
              ["SSR", "`@angular/ssr`, hydration, incremental hydration", "Next.js/Remix, Server Components"],
              ["Testing", "TestBed, Vitest (default) or Karma", "React Testing Library + Jest/Vitest"],
              ["Learning curve", "Steeper (DI, RxJS, decorators)", "Smaller core, more choices to make"]
            ]
          },
          tips: [
            "Avoid tribal answers. Interviewers want trade-offs: consistency and built-ins vs flexibility and ecosystem.",
            "Modern Angular (standalone, signals, control flow) is much closer to other frameworks in feel than old NgModule-heavy Angular, which is worth mentioning."
          ],
          qa: [
            ["Angular vs React: what are the main differences?", "**Angular** is a complete, opinionated framework: TypeScript, templates, DI, router, forms and HTTP in one versioned package with a CLI. **React** is a rendering library: components are functions returning JSX, and you choose routing, state and data libraries yourself. Angular updates the DOM through compiled template instructions and signals; React re-renders and diffs a virtual DOM."],
            ["How do Angular signals compare to React state and hooks?", "Both hold state, but a **React** state change re-runs the component function and its children (unless memoised), while an **Angular signal** change notifies only the exact consumers that read it, with no re-execution of the component class. `computed` is like `useMemo` without a dependency array, and `effect` is like `useEffect` with automatic dependency tracking."],
            ["When would you pick Angular over React for a project?", "For **large enterprise apps** with many teams, long life spans and a need for consistency: one official way to do routing, forms, HTTP and DI, strong TypeScript, and coordinated upgrades with `ng update` migrations. React is often preferred for flexibility, a lighter start, React Native reuse, or when the team already knows its ecosystem."]
          ]
        }
      ]
    }
  ]
});

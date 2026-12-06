# Component contracts — Ultra Pro Glass
Propostas de contratos internos TypeScript, não APIs já implementadas. Reutilizar equivalentes existentes antes de criar componentes. Toda migração deve inventariar props, ações, eventos, estados e direitos por tela.
| Pattern | Base existente | Responsabilidade / variantes |
|---|---|---|
| EnterpriseAppShell | EnterpriseDashboard | tenant, slots header/nav/main, modal coordination |
| WorkspaceHeader | DashboardToolbar | title, company context, search, primary action, secondary actions |
| GlassBottomNav | MobileBottomNavigation | canonical destination IDs, active, badge, locked, safe area |
| ExpandableSidebar | EnterpriseSidebar | groups, current, visible/locked, controlled expansion |
| CommandPalette | CommandMenu | one controller, search index of eligible destinations |
| CompanyContext | CompanySwitcher | tenant switch, dirty guard, plan context |
| BreadcrumbBar | navigation registry | parent/detail, accessible back |
| ExecutiveKPI | MetricCard/StatsCard | metric ID, state, value, scope, trend, action |
| CompactMetricGrid | OverviewTab / MobileDashboardQuickAccess | shared metrics, responsive columns |
| ActionCenter | nextBestActions / profileHealth / reputation prompts | dedupe semantic action ID, severity, target, reasons |
| OpportunityRow | recent leads / LeadsOpportunities | id, status, source, time, summary, action |
| InsightCard | BuyerIntent/Overview | evidence, freshness, scope, link |
| ChartCard | OverviewCharts / ChartCard | chart + accessible values/table, shared date range |
| CompactDonut / ChannelBars | sources chart | exact counts/denominator, legend, no invented totals |
| DisclosurePanel | AttributionOverview | controlled collapsed state, summary, full content link |
| DataTable | existing DataTable | columns, sort, selection, pagination, row actions |
| ResponsiveDrawer | Sheet/Dialog | mobile sheet/fullscreen, desktop dialog/drawer, focus |
| StatusBadge | current badge | semantic state, text, no meaning by color alone |
| DateRangeControl | date picker | canonical interval and explicit timezone |
| EmptyState | existing empty states | reason, next action, compact |
| SkeletonCard | existing skeleton | same layout as successful data |
| FeatureGuard | FeatureGuard | enabled/locked/hidden/loading/error; backend authoritative |
| SafeAreaManager | shell / keyboard hooks | one bottom reserve, no overlay collision |
| ExportAction | existing export | same filtered scope and permissions, error state |
## Proposed view contracts
~~~ts
type MetricState =
  | { kind: 'ready'; value: number; asOf?: string }
  | { kind: 'loading' | 'unknown' | 'not_applicable' | 'locked' | 'error' };
type Range = { from: string; to: string; timezone: string; preset: string };
type MetricView = { id: string; state: MetricState; scope: string; range?: Range;
  unit: 'count' | 'percent' | 'minutes'; trend?: number | null; targetTab?: string };
type NavDestination = { id: string; labelKey: string; groupId: string;
  access: 'enabled' | 'locked' | 'hidden' | 'loading' | 'error';
  badgeCount?: number; aliases?: readonly string[] };
type ActionView = { id: string; label: string; reason: string;
  targetTab: string; severity: 'high' | 'medium' | 'low'; access: NavDestination['access'] };
~~~
No fallback from unknown to 0; stale ready data additionally marked by actual asOf/fetch state. No plan decision inferred from absence of payload.
## Surface templates
- Overview: header + range/export; four KPIs then response time; Action Center; recent opportunities (up to three preview, all via existing list); performance chart; acquisition summary with disclosure; profile health + intent (gated). No forced scroll through attribution to reach summary. All current rows/links available in full workspaces.
- Analytics/Tracking/Ranking/Intent: compact workspace header, scope/preset, KPIs, chart, then drilldown/tables/evidence. Tabs single row with controlled overflow or menu; no silently hidden tabs. Shared range only when definitions compatible.
- Reputation: inbox/list + detail drawer; collection CTA in context; QR/form/convite/widget embed retained; trust evidence remains distinct.
- Leads/Proposals/Messages: mobile list -> detail -> return; desktop split view or table/kanban. Keep filters, status, notes, PDF, eligible CTA, draft and messages; no fake data in empty state.
- Brand/Catalog/Projects/Media: responsive grid/list, actions in row overflow with primary edit; forms sections, upload/progress, validation, moderation, publish and archive unchanged.
- Ads/Integrations/Account: settings forms with grouped disclosure, plan limits, secret redaction, confirmation for destructive actions, support links retained.
- Each template has loading/zero/empty/error/locked/offline/partial/stale variants; preserve server error codes and retry. At 320 CSS px, use 2 columns or list if labels cannot fit; no page overflow.
## Consolidation safety
Do not delete old component until usage graph, route/role/action parity, analytics and tests confirm replacement. Maintain compatibility adapters and aliases; component registry should track source paths, owner, consumer, migration state. No duplication by merely moving components to another folder.

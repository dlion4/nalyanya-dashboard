"use client";

import {
  Background,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  Handle,
  Position,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { hierarchy, tree } from "d3-hierarchy";
import { Search, UsersRound, HeartHandshake, BriefcaseBusiness, HandHelping, Sparkles, Map as MapIcon, CircleHelp } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { BRANCH_BY_ID } from "@/data/family/branches";
import { CURRENT_USER_ID } from "@/data/heritage/lineage";
import { type FamilyGraph, type GraphNode } from "@/lib/family/graph";
import type { Member } from "@/types/family";
import type { SceneCommand } from "@/views/dashboard/lineage/scene/LineageScene";

const COMMUNITY = [
  { id: "circle-a1", name: "Grace Wanjiku", kind: "Family friend", role: "Family council · trusted friend", link: "NY-MBR-00019", icon: "friend" },
  { id: "circle-a2", name: "Pastor Daniel K.", kind: "Family friend", role: "Community elder · Kimilili", link: "NY-MBR-00001", icon: "friend" },
  { id: "circle-a3", name: "Mary Atieno", kind: "Family friend", role: "Long-time family friend", link: "NY-MBR-00005", icon: "friend" },
  { id: "circle-b1", name: "Joseph Barasa", kind: "Worker", role: "Farm steward · Kimilili", link: "NY-MBR-00003", icon: "work" },
  { id: "circle-b2", name: "Lilian Naliaka", kind: "Worker", role: "Household coordinator", link: "NY-MBR-00001", icon: "work" },
  { id: "circle-b3", name: "Peter Mwangi", kind: "Worker", role: "Rural roads project partner", link: "NY-MBR-00003", icon: "work" },
  { id: "circle-c1", name: "Mama Beatrice", kind: "Helper", role: "Community care volunteer", link: "NY-MBR-00011", icon: "help" },
  { id: "circle-c2", name: "Faith Njeri", kind: "Helper", role: "Reunion & events support", link: "NY-MBR-00005", icon: "help" },
  { id: "circle-c3", name: "David Wekesa", kind: "Helper", role: "Youth mentorship volunteer", link: "NY-MBR-00007", icon: "help" },
  { id: "circle-d1", name: "Nalyanya Family Trust", kind: "Organisation", role: "Shared family institution", link: "NY-MBR-00001", icon: "trust" },
  { id: "circle-d2", name: "Kimilili Primary", kind: "Organisation", role: "Family heritage school", link: "NY-MBR-00001", icon: "trust" },
  { id: "circle-d3", name: "Wakoli Family Council", kind: "Extended family", role: "Connected family branch", link: "NY-MBR-00009", icon: "trust" },
] as const;

type CommunityKind = (typeof COMMUNITY)[number]["kind"];
type FamilyNodeData = { member: Member; graphNode: GraphNode; focused: boolean; onPick: (id: string, branch?: string) => void };
type CircleData = { name: string; kind: CommunityKind; role: string; icon: string; onPick: () => void };
type LineageNode = Node<FamilyNodeData, "family"> | Node<CircleData, "circle">;

const kindColor: Record<CommunityKind, string> = {
  "Family friend": "#b797ed",
  Worker: "#75c7bd",
  Helper: "#f0bd69",
  Organisation: "#e99a9e",
  "Extended family": "#80b8ee",
};

const FamilyCard = memo(function FamilyCard({ data, selected }: NodeProps<Node<FamilyNodeData, "family">>) {
  const { member, graphNode } = data;
  const branch = BRANCH_BY_ID[graphNode.branchId];
  const name = `${member.preferredName} ${member.lastName}`;
  const deceased = Boolean(member.deathYear);
  return (
    <div className={`lineage-person-card${data.focused || selected ? " is-focused" : ""}${deceased ? " is-deceased" : ""}`}>
      <Handle type="target" position={Position.Top} className="lineage-handle" />
      <div className="lineage-person-top">
        <div className="lineage-avatar" style={{ background: branch?.color ?? "#d4a437" }}>{member.preferredName.slice(0, 1)}{member.lastName.slice(0, 1)}</div>
        <div className="lineage-person-copy">
          <div className="lineage-person-name">{name}</div>
          <div className="lineage-person-sub">{member.role} · Gen {member.generation}</div>
        </div>
        {data.focused && <span className="lineage-you-tag">{member.id === CURRENT_USER_ID ? "YOU" : "FOCUS"}</span>}
      </div>
      <div className="lineage-person-meta">
        <span className="lineage-branch-pill"><i style={{ background: branch?.color ?? "#d4a437" }} />{branch?.shortName ?? "Family"}</span>
        <span>{member.birthYear}{member.deathYear ? `–${member.deathYear}` : ""}</span>
      </div>
      <div className="lineage-person-role">{member.profession}</div>
      <Handle type="source" position={Position.Bottom} className="lineage-handle" />
    </div>
  );
});

const CircleCard = memo(function CircleCard({ data }: NodeProps<Node<CircleData, "circle">>) {
  const Icon = data.icon === "work" ? BriefcaseBusiness : data.icon === "help" ? HandHelping : data.icon === "friend" ? HeartHandshake : UsersRound;
  return (
    <div className="lineage-circle-card" style={{ "--circle-accent": kindColor[data.kind] } as CSSProperties}>
      <Handle type="target" position={Position.Top} className="lineage-handle" />
      <span className="lineage-circle-icon"><Icon size={15} /></span>
      <div className="lineage-circle-copy">
        <strong>{data.name}</strong>
        <span>{data.role}</span>
      </div>
      <span className="lineage-circle-kind">{data.kind}</span>
      <Handle type="source" position={Position.Bottom} className="lineage-handle" />
    </div>
  );
});

const nodeTypes = { family: FamilyCard, circle: CircleCard };
const communityFilters: Array<{ kind: CommunityKind; title: string; icon: typeof UsersRound }> = [
  { kind: "Extended family", title: "Extended", icon: UsersRound },
  { kind: "Family friend", title: "Friends", icon: HeartHandshake },
  { kind: "Worker", title: "Workers", icon: BriefcaseBusiness },
  { kind: "Helper", title: "Helpers", icon: HandHelping },
  { kind: "Organisation", title: "Organisations", icon: Sparkles },
];

function lineageLayout(graph: FamilyGraph) {
  const members = graph.members;
  const byId = new Map(members.map((member) => [member.id, member]));
  const children = new Map<string, Member[]>();
  const roots: Member[] = [];
  for (const member of members) {
    if (member.parentId && byId.has(member.parentId)) {
      const siblings = children.get(member.parentId) ?? [];
      siblings.push(member);
      children.set(member.parentId, siblings);
    } else roots.push(member);
  }
  const visited = new Set<string>();
  type LayoutDatum = { id: string; member: Member | null; children: LayoutDatum[] };
  const makeTree = (member: Member): LayoutDatum => {
    if (visited.has(member.id)) return { id: member.id, member, children: [] as ReturnType<typeof makeTree>[] };
    visited.add(member.id);
    const kids = (children.get(member.id) ?? []).filter((child) => !visited.has(child.id)).map(makeTree);
    return { id: member.id, member, children: kids };
  };
  const forest = { id: "__nalyanya_root__", member: null as Member | null, children: roots.map(makeTree) };
  for (const member of members) if (!visited.has(member.id)) forest.children.push(makeTree(member));
  const layout = tree<typeof forest>().nodeSize([292, 250]);
  const positions = new Map<string, { x: number; y: number }>();
  const root = hierarchy(forest, (node) => node.children.length ? node.children : undefined);
  layout(root).descendants().forEach((node) => {
    if (!node.data.member) return;
    positions.set(node.data.member.id, {
      x: node.x,
      y: (node.data.member.generation - 1) * 250,
    });
  });
  return positions;
}

function InfiniteCanvasContent({ graph, focusKey, visibleGens, visibleBranches, showWhere, command, onPick }: {
  graph: FamilyGraph;
  focusKey: string | null;
  visibleGens: number[] | null;
  visibleBranches: string[] | null;
  showWhere: boolean;
  command: SceneCommand;
  onPick: (id: string, branch?: string) => void;
}) {
  const { fitView, getNodes } = useReactFlow<LineageNode>();
  const [search, setSearch] = useState("");
  const [shownCircleKinds, setShownCircleKinds] = useState<Set<CommunityKind>>(() => new Set(communityFilters.map(({ kind }) => kind)));
  const [showCommunity, setShowCommunity] = useState(true);
  const [ready, setReady] = useState(false);
  const layout = useMemo(() => lineageLayout(graph), [graph]);
  const focusedId = focusKey?.split("@")[0] ?? null;
  const q = search.trim().toLocaleLowerCase();

  const { nodes, edges } = useMemo(() => {
    const nextNodes: LineageNode[] = [];
    const nextEdges: Edge[] = [];
    const memberIds = new Set(graph.members.map((member) => member.id));
    const filteredIds = new Set<string>();
    for (const member of graph.members) {
      const qMatch = !q || `${member.preferredName} ${member.lastName} ${member.role} ${member.profession} ${member.id}`.toLocaleLowerCase().includes(q);
      const generationMatch = !visibleGens || visibleGens.includes(member.generation);
      const branchMatch = !visibleBranches || visibleBranches.includes(member.branchId);
      if (qMatch && generationMatch && branchMatch) filteredIds.add(member.id);
      const position = layout.get(member.id) ?? { x: 0, y: (member.generation - 1) * 250 };
      const graphNode = graph.nodeById.get(member.id)!;
      nextNodes.push({
        id: member.id,
        type: "family",
        position,
        data: { member, graphNode, focused: member.id === focusedId, onPick },
        hidden: !(qMatch && generationMatch && branchMatch),
      });
    }
    for (const link of graph.edges) {
      if (!memberIds.has(link.fromKey) || !memberIds.has(link.toKey)) continue;
      nextEdges.push({
        id: `parent-${link.fromKey}-${link.toKey}`,
        source: link.fromKey,
        target: link.toKey,
        type: "smoothstep",
        animated: link.toKey === focusedId,
        hidden: !filteredIds.has(link.fromKey) || !filteredIds.has(link.toKey),
        style: { stroke: BRANCH_BY_ID[link.branchId]?.color ?? "#b6a675", strokeWidth: 1.6, opacity: 0.72 },
      });
    }
    for (const link of graph.spouseLinks) {
      nextEdges.push({
        id: `union-${link.fromKey}-${link.toKey}`,
        source: link.fromKey,
        target: link.toKey,
        type: "straight",
        hidden: !filteredIds.has(link.fromKey) || !filteredIds.has(link.toKey),
        style: { stroke: "#f3a18c", strokeWidth: 2, strokeDasharray: "5 4", opacity: 0.9 },
        label: "union",
        labelStyle: { fill: "#fff6e8", fontSize: 9 },
        labelBgStyle: { fill: "#18372b", fillOpacity: 0.9 },
      });
    }
    if (showWhere) {
      for (const node of graph.presenceNodes) {
        const original = layout.get(node.id) ?? { x: 0, y: 0 };
        const branchIndex = graph.branches.findIndex((branch) => branch.id === node.branchId);
        const position = { x: original.x + 115 + branchIndex * 14, y: original.y + 125 };
        nextNodes.push({
          id: node.key,
          type: "family",
          position,
          data: { member: node.member, graphNode: node, focused: focusKey === node.key, onPick },
          hidden: !(visibleGens?.includes(node.generation) ?? true) || !(visibleBranches?.includes(node.branchId) ?? true) || Boolean(q && !`${node.member.preferredName} ${node.label}`.toLocaleLowerCase().includes(q)),
            className: "lineage-presence-node",
        });
        nextEdges.push({
          id: `presence-${node.key}`,
          source: node.id,
          target: node.key,
          type: "smoothstep",
          hidden: !showWhere || !filteredIds.has(node.id),
          style: { stroke: "#e9ca78", strokeWidth: 1.8, strokeDasharray: "3 5" },
          label: node.label,
          labelStyle: { fill: "#fff6df", fontSize: 10 },
          labelBgStyle: { fill: "#18372b", fillOpacity: 0.9 },
        });
      }
    }
    if (showCommunity) {
      const baseX = Math.max(...Array.from(layout.values(), (position) => position.x), 0) + 620;
      const kinds = communityFilters.map((filter) => filter.kind);
      const rowByKind = new Map(kinds.map((kind, index) => [kind, index]));
      const communityItems = COMMUNITY.filter((person) => shownCircleKinds.has(person.kind) && (!q || `${person.name} ${person.kind} ${person.role}`.toLocaleLowerCase().includes(q)));
      communityItems.forEach((person, index) => {
        const lane = rowByKind.get(person.kind) ?? 0;
        const position = { x: baseX + (index % 2) * 330, y: (graph.generations.length + lane) * 250 + Math.floor(index / 2) * 160 };
        nextNodes.push({
          id: person.id,
          type: "circle",
          position,
          data: { name: person.name, kind: person.kind, role: person.role, icon: person.icon, onPick: () => onPick(person.link) },
          });
        if (memberIds.has(person.link)) {
          nextEdges.push({
            id: `circle-link-${person.id}`,
            source: person.link,
            target: person.id,
            type: "smoothstep",
            style: { stroke: kindColor[person.kind], strokeWidth: 1.6, strokeDasharray: "2 5", opacity: 0.7 },
            label: "connected to",
            labelStyle: { fill: "#d5e3d9", fontSize: 10 },
            labelBgStyle: { fill: "#163327", fillOpacity: 0.92 },
          });
        }
      });
    }
    return { nodes: nextNodes, edges: nextEdges };
  }, [graph, layout, focusedId, focusKey, visibleGens, visibleBranches, showWhere, showCommunity, shownCircleKinds, q, onPick]);

  useEffect(() => {
    if (!ready) return;
    if (!command) return;
    const options = command.kind === "branch" && command.branchId
      ? { nodes: getNodes().filter((node) => !node.hidden && (node.data as FamilyNodeData | CircleData).hasOwnProperty("member") && (node.data as FamilyNodeData).graphNode.branchId === command.branchId) }
      : { nodes: getNodes().filter((node) => !node.hidden) };
    void fitView({ ...options, padding: 0.22, duration: 700, minZoom: 0.04, maxZoom: 1.1 });
  }, [command, ready, fitView, getNodes]);

  const onInit = useCallback(() => {
    setReady(true);
  }, []);

  const toggleCircleKind = (kind: CommunityKind) => {
    setShownCircleKinds((current) => {
      const next = new Set(current);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  return (
    <div className="lineage-infinite-canvas absolute inset-0">
      <ReactFlow<LineageNode>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => {
          if (node.type === "family") {
            const data = node.data as FamilyNodeData;
            data.onPick(data.member.id, data.graphNode.kind === "presence" ? data.graphNode.branchId : undefined);
          } else if (node.type === "circle") (node.data as CircleData).onPick();
        }}
        onInit={onInit}
        fitView
        fitViewOptions={{ padding: 0.22, minZoom: 0.045, maxZoom: 0.82 }}
        minZoom={0.025}
        maxZoom={2}
        zoomOnDoubleClick={false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        defaultEdgeOptions={{ interactionWidth: 16 }}
      >
        <Background color="rgba(221, 236, 224, .14)" gap={28} size={1} />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeColor={(node) => node.type === "circle" ? kindColor[(node.data as CircleData).kind] : BRANCH_BY_ID[(node.data as FamilyNodeData).graphNode.branchId]?.color ?? "#d4a437"}
          maskColor="rgba(3, 17, 12, .72)"
          className="lineage-minimap"
        />
        <Panel position="top-left" className="lineage-canvas-toolbar">
          <div className="lineage-canvas-toolbar-main">
            <span className="lineage-map-mark"><MapIcon size={17} /></span>
            <div className="lineage-toolbar-title"><strong>Living lineage map</strong><span>Every generation. Every connection.</span></div>
            <div className="lineage-toolbar-stat"><b>{graph.members.length}</b><span>family</span></div>
            <div className="lineage-toolbar-stat"><b>{COMMUNITY.length}</b><span>community</span></div>
            <div className="lineage-map-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find anyone or anything…" aria-label="Search all family and community connections" /></div>
            <button className={`lineage-circle-toggle${showCommunity ? " active" : ""}`} type="button" onClick={() => setShowCommunity((shown) => !shown)} aria-pressed={showCommunity}><UsersRound size={15} /> Circle <span>{showCommunity ? "on" : "off"}</span></button>
            <button className="lineage-map-help" type="button" title="Scroll to zoom · drag to explore · select a person for their profile"><CircleHelp size={17} /><span className="sr-only">Canvas navigation help</span></button>
          </div>
          {showCommunity && <div className="lineage-community-filters">
            <span className="lineage-filter-label">Connected circle</span>
            {communityFilters.map(({ kind, title, icon: Icon }) => {
              const enabled = shownCircleKinds.has(kind);
              return <button key={kind} type="button" className={`lineage-circle-filter${enabled ? " active" : ""}`} style={{ "--circle-accent": kindColor[kind] } as CSSProperties} onClick={() => toggleCircleKind(kind)} aria-pressed={enabled}><Icon size={13} />{title}<span>{COMMUNITY.filter((item) => item.kind === kind).length}</span></button>;
            })}
          </div>}
        </Panel>
        <Panel position="top-right" className="lineage-generation-ruler">
          {graph.generations.map((generation) => <span key={generation} className={visibleGens && !visibleGens.includes(generation) ? "muted" : ""}>GEN {String(generation).padStart(2, "0")}</span>)}
          {showWhere && <span className="presence-legend">◌ Multi-branch presence</span>}
        </Panel>
        <Panel position="bottom-center" className="lineage-canvas-caption">
          <span><i className="lineage-key family-key" />Family links</span><span><i className="lineage-key union-key" />Marriage / union</span><span><i className="lineage-key community-key" />Community connection</span>
        </Panel>
      </ReactFlow>
    </div>
  );
}

export type InfiniteLineageCanvasProps = {
  graph: FamilyGraph;
  focusKey: string | null;
  visibleGens: number[] | null;
  visibleBranches: string[] | null;
  showWhere: boolean;
  command: SceneCommand;
  onPick: (id: string, branch?: string) => void;
};

export function InfiniteLineageCanvas(props: InfiniteLineageCanvasProps) {
  return <ReactFlowProvider><InfiniteCanvasContent {...props} /></ReactFlowProvider>;
}

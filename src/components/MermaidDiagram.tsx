import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Maximize2,
  RotateCcw,
  Workflow,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface MermaidDiagramProps {
  code: string;
}

type ViewMode = "preview" | "code";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

let mermaidLoader: Promise<typeof import("mermaid")["default"]> | null = null;
let mermaidInitialized = false;

function getMermaid() {
  if (!mermaidLoader) {
    mermaidLoader = import("mermaid").then((mod) => {
      const instance = mod.default;
      if (!mermaidInitialized) {
        instance.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          suppressErrorRendering: true,
          htmlLabels: false,
          theme: "base",
          fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
          themeVariables: {
            background: "#FAF8F3",
            primaryColor: "#EFF6FF",
            primaryTextColor: "#18181B",
            primaryBorderColor: "#93C5FD",
            secondaryColor: "#F5EFE6",
            secondaryTextColor: "#18181B",
            secondaryBorderColor: "#DCD5C9",
            tertiaryColor: "#F0FDF4",
            tertiaryTextColor: "#14532D",
            tertiaryBorderColor: "#86EFAC",
            lineColor: "#52525B",
            textColor: "#18181B",
            mainBkg: "#FFFFFF",
            nodeBorder: "#93C5FD",
            clusterBkg: "#F7F4EE",
            clusterBorder: "#DCD5C9",
            edgeLabelBackground: "#FAF8F3",
            actorBkg: "#FFFFFF",
            actorBorder: "#93C5FD",
            actorTextColor: "#18181B",
            signalColor: "#3F3F46",
            signalTextColor: "#18181B",
            noteBkgColor: "#FEF9C3",
            noteBorderColor: "#FDE047",
            noteTextColor: "#713F12",
          },
          flowchart: {
            curve: "basis",
            padding: 14,
            useMaxWidth: false,
          },
          sequence: {
            useMaxWidth: false,
          },
        });
        mermaidInitialized = true;
      }
      return instance;
    });
  }
  return mermaidLoader;
}

/** Parse Mermaid SVG markup safely and return a clean cloned `<svg>` element + intrinsic dimensions. */
function buildSanitizedSvgNode(rawSvg: string): {
  element: SVGSVGElement;
  serialized: string;
  naturalWidth: number | null;
  naturalHeight: number | null;
} | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawSvg, "text/html");
  const svg = doc.body.querySelector("svg");
  if (!svg) return null;

  // Defense-in-depth strip beyond Mermaid's DOMPurify ("strict" mode)
  svg.querySelectorAll("script, iframe, object, embed").forEach((el) => el.remove());
  for (const el of [svg, ...Array.from(svg.querySelectorAll("*"))]) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (
        name.startsWith("on") ||
        ((name === "href" || name === "xlink:href") && val.startsWith("javascript:"))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  }

  let naturalWidth: number | null = null;
  let naturalHeight: number | null = null;
  const viewBox = svg.getAttribute("viewBox");
  if (viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) {
      naturalWidth = parts[2];
      naturalHeight = parts[3];
    }
  }
  if (!naturalWidth) {
    const wAttr = Number.parseFloat(svg.getAttribute("width") || "");
    const hAttr = Number.parseFloat(svg.getAttribute("height") || "");
    if (Number.isFinite(wAttr) && wAttr > 0) naturalWidth = wAttr;
    if (Number.isFinite(hAttr) && hAttr > 0) naturalHeight = hAttr;
  }

  svg.removeAttribute("style");
  const imported = document.importNode(svg, true) as unknown as SVGSVGElement;
  const serialized = new XMLSerializer().serializeToString(imported);

  return { element: imported, serialized, naturalWidth, naturalHeight };
}

function SvgCanvas({
  rawSvg,
  zoom,
  compact,
}: {
  rawSvg: string;
  zoom: number;
  compact: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const parsed = buildSanitizedSvgNode(rawSvg);
    if (!parsed) {
      host.replaceChildren();
      return;
    }

    const { element, naturalWidth, naturalHeight } = parsed;
    element.style.display = "block";
    element.style.flexShrink = "0";
    element.style.height = "auto";
    element.style.maxWidth = "none";

    if (naturalWidth && naturalWidth > 0) {
      element.style.width = `${Math.round(naturalWidth * zoom)}px`;
      if (naturalHeight && naturalHeight > 0) {
        element.style.minHeight = `${Math.round(naturalHeight * zoom)}px`;
      }
    } else {
      element.style.width = `${Math.round(100 * zoom)}%`;
    }

    host.replaceChildren(element);
  }, [rawSvg, zoom]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el || e.button !== 0) return;
    if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = scrollRef.current;
    if (!drag?.active || !el) return;
    el.scrollLeft = drag.scrollLeft - (e.clientX - drag.startX);
    el.scrollTop = drag.scrollTop - (e.clientY - drag.startY);
  };

  const stopDragging = () => {
    dragStateRef.current = null;
  };

  return (
    <div
      ref={scrollRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={stopDragging}
      onMouseLeave={stopDragging}
      className={`overflow-auto paper-grid-cobalt select-none cursor-grab active:cursor-grabbing ${
        compact ? "max-h-[340px] p-3" : "h-full p-6"
      }`}
    >
      <div
        ref={hostRef}
        className="w-max min-w-full flex items-center justify-center"
      />
    </div>
  );
}

export const MermaidDiagram: React.FC<MermaidDiagramProps> = ({ code }) => {
  const reactId = useId();
  const safeBaseId = `mermaid_${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const renderCountRef = useRef(0);

  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [diagramType, setDiagramType] = useState<string>("");
  const [renderError, setRenderError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [copied, setCopied] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const trimmedCode = code.trim();

  useEffect(() => {
    let cancelled = false;
    const renderId = `${safeBaseId}_${++renderCountRef.current}`;

    async function renderDiagram() {
      if (!trimmedCode) {
        setIsLoading(false);
        setSvgMarkup(null);
        setRenderError("Empty Mermaid diagram block.");
        return;
      }

      setIsLoading(true);
      setRenderError(null);

      try {
        const mermaid = await getMermaid();
        const parsed = await mermaid.parse(trimmedCode, { suppressErrors: true });
        if (!parsed) {
          if (!cancelled) {
            setSvgMarkup(null);
            setDiagramType("");
            setRenderError("Invalid or incomplete Mermaid diagram syntax.");
            setIsLoading(false);
          }
          return;
        }

        const result = await mermaid.render(renderId, trimmedCode);
        if (cancelled) return;

        setDiagramType(parsed.diagramType || mermaid.detectType(trimmedCode) || "");
        setSvgMarkup(result.svg);
        setRenderError(null);
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error && err.message
            ? err.message.split("\n")[0].slice(0, 140)
            : "Unable to render Mermaid diagram.";
        setSvgMarkup(null);
        setRenderError(message);
      } finally {
        // Guard against stray temporary nodes if Mermaid created one in document.body
        document.getElementById(renderId)?.remove();
        document.getElementById(`d${renderId}`)?.remove();
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [trimmedCode, safeBaseId]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }, [code]);

  const handleDownloadSvg = useCallback(() => {
    if (!svgMarkup) return;
    const parsed = buildSanitizedSvgNode(svgMarkup);
    const svgContent = parsed ? parsed.serialized : svgMarkup;
    const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = (diagramType || "mermaid")
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-");
    a.href = url;
    a.download = `${slug}-diagram.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [svgMarkup, diagramType]);

  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))));
  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))));
  const resetZoom = () => setZoom(1);

  const canShowPreview = viewMode === "preview" && !renderError && Boolean(svgMarkup);

  const renderToolbar = (inModal: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F2EDE3] border-b border-[#DCD5C9]">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#18181B]">
          <Workflow className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
          <span>Mermaid</span>
        </span>
        {diagramType && !renderError && (
          <span className="px-1.5 py-0.5 rounded-md bg-white/90 border border-[#DCD5C9] text-[10px] font-mono text-[#52525B] truncate max-w-[110px]">
            {diagramType}
          </span>
        )}
        <div
          role="tablist"
          aria-label="Diagram view mode"
          className="inline-flex items-center rounded-lg bg-[#E6DFD2] p-0.5 border border-[#D4CCB9]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "preview"}
            disabled={Boolean(renderError)}
            onClick={() => setViewMode("preview")}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              viewMode === "preview" && !renderError
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#52525B] hover:text-[#18181B]"
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Preview</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "code" || Boolean(renderError)}
            onClick={() => setViewMode("code")}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              viewMode === "code" || renderError
                ? "bg-white text-[#18181B] shadow-xs"
                : "text-[#52525B] hover:text-[#18181B]"
            }`}
          >
            <Code2 className="w-3 h-3" />
            <span>Code</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1">
        {canShowPreview && (
          <div className="inline-flex items-center rounded-lg bg-white/90 border border-[#DCD5C9] px-1 py-0.5 mr-0.5">
            <button
              type="button"
              onClick={zoomOut}
              disabled={zoom <= MIN_ZOOM}
              title="Zoom out"
              aria-label="Zoom out diagram"
              className="p-1 text-[#52525B] hover:text-[#18181B] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom to 100%"
              aria-label="Reset diagram zoom"
              className="px-1.5 text-[10px] font-mono font-medium text-[#3F3F46] hover:text-[#18181B] cursor-pointer tabular-nums inline-flex items-center gap-0.5"
            >
              <span>{Math.round(zoom * 100)}%</span>
              {zoom !== 1 && <RotateCcw className="w-2.5 h-2.5 text-[#71717A]" />}
            </button>
            <button
              type="button"
              onClick={zoomIn}
              disabled={zoom >= MAX_ZOOM}
              title="Zoom in"
              aria-label="Zoom in diagram"
              className="p-1 text-[#52525B] hover:text-[#18181B] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleCopy}
          title="Copy Mermaid source"
          aria-label="Copy Mermaid source"
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/90 hover:bg-white border border-[#DCD5C9] text-[10.5px] font-medium text-[#3F3F46] hover:text-[#18181B] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-600" />
              <span className="text-emerald-700">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span className="hidden sm:inline">Copy</span>
            </>
          )}
        </button>

        {svgMarkup && !renderError && (
          <button
            type="button"
            onClick={handleDownloadSvg}
            title="Download diagram as SVG"
            aria-label="Download diagram SVG"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/90 hover:bg-white border border-[#DCD5C9] text-[10.5px] font-medium text-[#3F3F46] hover:text-[#18181B] transition-colors cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">SVG</span>
          </button>
        )}

        {inModal ? (
          <button
            type="button"
            onClick={() => setIsFullscreen(false)}
            title="Close fullscreen preview"
            aria-label="Close fullscreen preview"
            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white hover:bg-[#FAF8F3] border border-[#DCD5C9] text-[#18181B] transition-colors cursor-pointer ml-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          svgMarkup &&
          !renderError && (
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              title="Expand diagram preview"
              aria-label="Expand diagram preview"
              className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/90 hover:bg-white border border-[#DCD5C9] text-[#3F3F46] hover:text-[#18181B] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )
        )}
      </div>
    </div>
  );

  const renderBody = (inModal: boolean) => {
    if (isLoading) {
      return (
        <div className="px-4 py-8 text-center text-xs text-[#52525B] bg-[#FAF8F3]">
          Rendering diagram preview…
        </div>
      );
    }

    if (renderError || viewMode === "code" || !svgMarkup) {
      return (
        <div>
          {renderError && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 border-b border-amber-200/80 text-[11px] text-amber-900">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">
                Showing Mermaid source fallback ({renderError})
              </span>
            </div>
          )}
          <pre
            className={`p-3 overflow-x-auto bg-[#1E1E2E] text-[#E2E8F0] text-[11.5px] font-mono leading-relaxed m-0 ${
              inModal ? "max-h-[75vh]" : "max-h-[300px]"
            }`}
          >
            <code>{code}</code>
          </pre>
        </div>
      );
    }

    if (!inModal && isFullscreen) {
      return (
        <div className="px-4 py-6 text-center text-xs text-[#52525B] bg-[#FAF8F3]">
          Diagram expanded in fullscreen preview.
        </div>
      );
    }

    return <SvgCanvas rawSvg={svgMarkup} zoom={zoom} compact={!inModal} />;
  };

  return (
    <>
      <div className="my-2.5 rounded-xl overflow-hidden border border-[#DCD5C9] bg-[#FAF8F3] shadow-xs">
        {renderToolbar(false)}
        {renderBody(false)}
      </div>

      {isFullscreen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Expanded Mermaid diagram preview"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsFullscreen(false);
            }}
            className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
          >
            <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden border border-[#DCD5C9] bg-[#FAF8F3] shadow-2xl">
              {renderToolbar(true)}
              <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                {renderBody(true)}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

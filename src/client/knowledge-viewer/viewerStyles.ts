export const viewerStyles = `
.kb-reader-root {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #ffffff;
}
.kb-reader-root button,
.kb-reader-root .badge {
  white-space: nowrap;
  flex-shrink: 0;
}
.kb-reader-toolbar {
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
  flex-shrink: 0;
}
.kb-reader-header-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  min-width: 0;
  padding: 8px 14px 6px;
}
.kb-reader-action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: nowrap;
  min-width: 0;
  padding: 0 14px 8px;
}
.kb-reader-actions-left,
.kb-reader-actions-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.kb-reader-ext {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  white-space: nowrap;
  flex-shrink: 0;
}
.kb-reader-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kb-reader-space {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex-shrink: 0;
}
.kb-mode-switch {
  display: inline-flex;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  overflow: hidden;
  background: #ffffff;
}
.kb-reader-root .kb-mode-btn {
  border: none;
  border-radius: 0;
  background: transparent;
  padding: 4px 10px;
  font-size: 12px;
  color: #475569;
  cursor: pointer;
}
.kb-reader-root .kb-mode-btn + .kb-mode-btn {
  border-left: 1px solid #e2e8f0;
}
.kb-reader-root .kb-mode-btn.kb-mode-btn-active {
  background: #2563eb;
  color: #ffffff;
  font-weight: 500;
}
.kb-reader-viewport {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.kb-reader-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 18px 20px;
}
.kb-markdown-body {
  max-width: 780px;
  margin: 0 auto;
  font-size: 13px;
  line-height: 1.75;
  color: #1e293b;
  word-break: break-word;
}
.kb-markdown-body h1,
.kb-markdown-body h2,
.kb-markdown-body h3 {
  color: #0f172a;
  font-weight: 650;
  margin: 16px 0 8px;
  line-height: 1.35;
}
.kb-markdown-body h1 {
  font-size: 17px;
  padding-bottom: 6px;
  border-bottom: 1px solid #e2e8f0;
}
.kb-markdown-body h2 { font-size: 15px; }
.kb-markdown-body h3 { font-size: 14px; }
.kb-markdown-body p { margin: 8px 0; }
.kb-markdown-body ul,
.kb-markdown-body ol { padding-left: 20px; margin: 8px 0; }
.kb-markdown-body blockquote {
  margin: 10px 0;
  padding: 6px 12px;
  border-left: 3px solid #94a3b8;
  background: #f8fafc;
  color: #475569;
}
.kb-markdown-body pre {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 10px 12px;
  overflow: auto;
  font-size: 12px;
}
.kb-markdown-body code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  background: #f1f5f9;
  padding: 1px 4px;
  border-radius: 4px;
}
.kb-markdown-body pre code { background: transparent; padding: 0; }
.kb-table-wrap {
  overflow-x: auto;
  margin: 12px 0;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
}
.kb-table-wrap table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.kb-table-wrap th,
.kb-table-wrap td {
  padding: 7px 10px;
  border-bottom: 1px solid #e2e8f0;
  border-right: 1px solid #e2e8f0;
  text-align: left;
  vertical-align: top;
}
.kb-table-wrap th {
  background: #f8fafc;
  font-weight: 600;
  color: #0f172a;
}
.kb-table-wrap tr:last-child td { border-bottom: none; }
.kb-table-wrap th:last-child,
.kb-table-wrap td:last-child { border-right: none; }
.kb-md-img {
  max-width: 100%;
  height: auto;
  border-radius: 6px;
  border: 1px solid #e2e8f0;
  margin: 8px 0;
  display: block;
}
.kb-img-fallback {
  display: inline-block;
  padding: 4px 10px;
  font-size: 12px;
  color: #64748b;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 6px;
}
.kb-subviewer {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}
.kb-subtoolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.kb-subtoolbar-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.kb-sheet-tabs {
  max-width: 65%;
  overflow-x: auto;
  flex-wrap: nowrap;
}
.kb-btn-active {
  background: #2563eb !important;
  color: #ffffff !important;
  border-color: #2563eb !important;
}
.kb-mono-readout {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #475569;
  font-variant-numeric: tabular-nums;
}
.kb-filter-input {
  font-size: 12px;
  padding: 4px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  width: 170px;
}
.kb-canvas-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.kb-stage-img {
  border-radius: 6px;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.12);
  background: #ffffff;
}
.kb-table-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.kb-grid-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.kb-grid-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #f8fafc;
  color: #0f172a;
  font-weight: 600;
  text-align: left;
  padding: 7px 10px;
  border-bottom: 1px solid #cbd5e1;
  border-right: 1px solid #e2e8f0;
  white-space: nowrap;
}
.kb-grid-table tbody td {
  padding: 6px 10px;
  border-bottom: 1px solid #e2e8f0;
  border-right: 1px solid #f1f5f9;
  white-space: nowrap;
}
.kb-grid-table tbody tr:hover td { background: #f8fafc; }
.kb-row-num {
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
  width: 44px;
}
.kb-empty-cell {
  text-align: center;
  color: #64748b;
  padding: 24px;
}
.kb-docx-stage,
.kb-pptx-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  background: #f1f5f9;
  padding: 16px;
}
.kb-pptx-host {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}
.kb-pdf-stage {
  flex: 1;
  min-height: 0;
  display: flex;
}
.kb-pdf-frame {
  flex: 1;
  width: 100%;
  height: 100%;
  border: none;
  background: #ffffff;
}
.kb-audio-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 20px;
}
.kb-audio-card {
  max-width: 720px;
  margin: 0 auto 16px;
  padding: 14px 16px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
}
.kb-audio-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}
.kb-audio-player { width: 100%; }
.kb-audio-transcript {
  max-width: 720px;
  margin: 0 auto;
}
.kb-section-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 8px;
}
.kb-xmind-stage,
.kb-text-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 18px 20px;
}
.kb-xmind-branch { margin: 4px 0; }
.kb-xmind-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.kb-xmind-toggle {
  width: 22px;
  height: 22px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.kb-xmind-dot {
  width: 22px;
  text-align: center;
  color: #94a3b8;
}
.kb-xmind-label {
  font-size: 13px;
  padding: 4px 10px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #f8fafc;
}
.kb-xmind-children {
  margin-left: 11px;
  padding-left: 16px;
  border-left: 1px solid #cbd5e1;
}
.kb-pre-code {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 14px;
}
.kb-epub-stage {
  flex: 1;
  min-height: 0;
  position: relative;
  overflow: hidden;
}
.kb-epub-host {
  width: 100%;
  height: 100%;
}
.kb-loading-hint {
  padding: 24px;
  text-align: center;
  color: #64748b;
  font-size: 12px;
}
.kb-loading-center {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
}
.kb-spinner {
  width: 26px;
  height: 26px;
  border: 2.5px solid #e2e8f0;
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: kb-spin 0.75s linear infinite;
}
@keyframes kb-spin {
  to { transform: rotate(360deg); }
}
.kb-loading-text {
  font-size: 13px;
  color: #64748b;
}
.kb-error-text {
  font-size: 13px;
  color: #b91c1c;
  text-align: center;
  max-width: 360px;
  word-break: break-word;
}
.kb-fallback-banner {
  padding: 7px 14px;
  font-size: 12px;
  line-height: 1.5;
  color: #92400e;
  background: #fffbeb;
  border-bottom: 1px solid #fde68a;
  flex-shrink: 0;
}
.kb-hit-snippet {
  margin: 6px 0 0;
  font-size: 12px;
  color: #64748b;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}
`

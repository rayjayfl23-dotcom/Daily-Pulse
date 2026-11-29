import React, { useEffect } from "react";
import { BrowserRouter, Routes, Route, Outlet } from "react-router-dom";
import { GlobalContextProviders } from "./components/_globalContextProviders";
import Page_0 from "./pages/_index.tsx";
import PageLayout_0 from "./pages/_index.pageLayout.tsx";
import Page_1 from "./pages/privacy.tsx";
import PageLayout_1 from "./pages/privacy.pageLayout.tsx";
import Page_2 from "./pages/support.tsx";
import PageLayout_2 from "./pages/support.pageLayout.tsx";
import Page_3 from "./pages/__dev.store-shots.tsx";
import PageLayout_3 from "./pages/__dev.store-shots.pageLayout.tsx";
import Page_4 from "./pages/swipe.tsx";
import PageLayout_4 from "./pages/swipe.pageLayout.tsx";
import Page_5 from "./pages/me.tsx";
import PageLayout_5 from "./pages/me.pageLayout.tsx";
import Page_6 from "./pages/explore.tsx";
import PageLayout_6 from "./pages/explore.pageLayout.tsx";
import Page_7 from "./pages/lab.tsx";
import PageLayout_7 from "./pages/lab.pageLayout.tsx";
import Page_8 from "./pages/watch.tsx";
import PageLayout_8 from "./pages/watch.pageLayout.tsx";
import Page_9 from "./pages/story.tsx";
import PageLayout_9 from "./pages/story.pageLayout.tsx";
import Page_10 from "./pages/login.tsx";
import PageLayout_10 from "./pages/login.pageLayout.tsx";

if (!window.requestIdleCallback) {
  window.requestIdleCallback = (cb) => {
    setTimeout(cb, 1);
  };
}

import "./base.css";

const fileNameToRoute = new Map([["./pages/_index.tsx","/"],["./pages/privacy.tsx","/privacy"],["./pages/support.tsx","/support"],["./pages/__dev.store-shots.tsx","/__dev/store-shots"],["./pages/swipe.tsx","/swipe"],["./pages/me.tsx","/me"],["./pages/explore.tsx","/explore"],["./pages/lab.tsx","/lab"],["./pages/watch.tsx","/watch"],["./pages/story.tsx","/story"],["./pages/login.tsx","/login"]]);
const fileNameToComponent = new Map([
    ["./pages/_index.tsx", Page_0],
["./pages/privacy.tsx", Page_1],
["./pages/support.tsx", Page_2],
["./pages/__dev.store-shots.tsx", Page_3],
["./pages/swipe.tsx", Page_4],
["./pages/me.tsx", Page_5],
["./pages/explore.tsx", Page_6],
["./pages/lab.tsx", Page_7],
["./pages/watch.tsx", Page_8],
["./pages/story.tsx", Page_9],
["./pages/login.tsx", Page_10],
  ]);

// Tells flootNativeHead (nativeHeadTags.ts) that a page's own render is on
// screen. Beside the page and inside its boundary, so the effect does not run
// while the page is suspended behind a loading fallback.
function PageMounted() {
  useEffect(() => {
    (window as any).__flootHeadPageMounted?.();
  }, []);
  return null;
}

function makePageRoute(filename: string) {
  const Component = fileNameToComponent.get(filename);
  return (
    <>
      <Component />
      <PageMounted />
    </>
  );
}

function toElement({
  trie,
  fileNameToRoute,
  makePageRoute,
}: {
  trie: LayoutTrie;
  fileNameToRoute: Map<string, string>;
  makePageRoute: (filename: string) => React.ReactNode;
}) {
  return [
    ...trie.topLevel.map((filename) => (
      <Route
        key={fileNameToRoute.get(filename)}
        path={fileNameToRoute.get(filename)}
        element={makePageRoute(filename)}
      />
    )),
    ...Array.from(trie.trie.entries()).map(([Component, child], index) => (
      <Route
        key={index}
        element={
          <Component>
            <Outlet />
          </Component>
        }
      >
        {toElement({ trie: child, fileNameToRoute, makePageRoute })}
      </Route>
    )),
  ];
}

type LayoutTrieNode = Map<
  React.ComponentType<{ children: React.ReactNode }>,
  LayoutTrie
>;
type LayoutTrie = { topLevel: string[]; trie: LayoutTrieNode };
function buildLayoutTrie(layouts: {
  [fileName: string]: React.ComponentType<{ children: React.ReactNode }>[];
}): LayoutTrie {
  const result: LayoutTrie = { topLevel: [], trie: new Map() };
  Object.entries(layouts).forEach(([fileName, components]) => {
    let cur: LayoutTrie = result;
    for (const component of components) {
      if (!cur.trie.has(component)) {
        cur.trie.set(component, {
          topLevel: [],
          trie: new Map(),
        });
      }
      cur = cur.trie.get(component)!;
    }
    cur.topLevel.push(fileName);
  });
  return result;
}

function NotFound() {
  return (
    <div>
      <h1>Not Found</h1>
      <p>The page you are looking for does not exist.</p>
      <p>Go back to the <a href="/" style={{ color: 'blue' }}>home page</a>.</p>
    </div>
  );
}

import { useLocation, useNavigationType } from "react-router-dom";

export default function ScrollManager() {
  const { pathname, search, hash } = useLocation();
  const navType = useNavigationType(); // "PUSH" | "REPLACE" | "POP"

  useEffect(() => {
    // Back/forward: keep browser-like behavior
    if (navType === "POP") return;

    // Hash links: let the browser scroll to the anchor
    if (hash) return;

    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname, search, hash, navType]);

  return null;
}

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: false, v7_relativeSplatPath: false }}>
      <ScrollManager />
      <GlobalContextProviders>
        <Routes>
          {toElement({ trie: buildLayoutTrie({
"./pages/_index.tsx": PageLayout_0,
"./pages/privacy.tsx": PageLayout_1,
"./pages/support.tsx": PageLayout_2,
"./pages/__dev.store-shots.tsx": PageLayout_3,
"./pages/swipe.tsx": PageLayout_4,
"./pages/me.tsx": PageLayout_5,
"./pages/explore.tsx": PageLayout_6,
"./pages/lab.tsx": PageLayout_7,
"./pages/watch.tsx": PageLayout_8,
"./pages/story.tsx": PageLayout_9,
"./pages/login.tsx": PageLayout_10,
}), fileNameToRoute, makePageRoute })} 
          <Route path="*" element={<NotFound />} />
        </Routes>
      </GlobalContextProviders>
    </BrowserRouter>
  );
}

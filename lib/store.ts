import { useEffect, useState } from "react";
import { Data, empty, parse } from "./data";
const KEY = "zero-ai:v1";
export function useStore() {
  const [data, setData] = useState<Data>(empty);
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    try { setData(parse(localStorage.getItem(KEY))); setReady(true); } catch { setWarning("Browser storage is unavailable."); }
  }, []);
  useEffect(() => {
    if (ready) try { localStorage.setItem(KEY, JSON.stringify(data)); setWarning(""); } catch { setWarning("Could not save in this browser."); }
  }, [data, ready]);
  return { data, setData, warning };
}

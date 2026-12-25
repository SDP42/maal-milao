"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { useLang } from "@/lib/i18n/local";

export interface SnapHandle { take: () => void }
/** A live camera inside the page, so a bill or a packet can be photographed by saying so. The picture is used only when it is taken. */
export default function Snap({ ref, hint, onPhoto, onFail, onClose }: { ref: Ref<SnapHandle>; hint?: string; onPhoto: (photo: Blob) => void; onFail: () => void; onClose: () => void }) {
  const { t } = useLang();
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const fail = useRef(onFail);
  useEffect(() => { fail.current = onFail; });
  useEffect(() => {
    let live = true;
    let stream: MediaStream | null = null;
    const get = navigator.mediaDevices?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
    if (!get) { fail.current(); return; }
    get.then((s) => {
      if (!live) return s.getTracks().forEach((x) => x.stop());
      stream = s;
      if (video.current) video.current.srcObject = s;
    }).catch(() => { if (live) fail.current(); });
    return () => { live = false; stream?.getTracks().forEach((x) => x.stop()); };
  }, []);
  const take = () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight });
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) onPhoto(b); }, "image/jpeg", 0.92);
  };
  useImperativeHandle(ref, () => ({ take }));
  return <div className="snap" data-ready={ready || undefined}><video ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)} /><p>{hint ?? t("Bill poora dikhe, phir boliye: photo lo")}</p><div className="acts"><button type="button" className="btn main" disabled={!ready} onClick={take}>{t("Photo lo")}</button><button type="button" className="btn quiet" onClick={onClose}>{t("Band karo")}</button></div></div>;
}

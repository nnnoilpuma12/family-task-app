"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useDragControls } from "framer-motion";
import { useDialogAccessibility } from "@/hooks/use-dialog-accessibility";

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  ariaLabel?: string;
  children: React.ReactNode;
  elevated?: boolean;
}

export function BottomSheet({ isOpen, onClose, title, ariaLabel, children, elevated = false }: BottomSheetProps) {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [isTablet, setIsTablet] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  useDialogAccessibility(isOpen, onClose, dialogRef);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setIsTablet(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsTablet(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const vv = window.visualViewport;
    if (!vv) return;

    const handleResize = () => {
      // キーボードが開くとvisualViewportの高さが縮む
      const diff = window.innerHeight - vv.height;
      // 閾値を設けてURLバー変化との誤検知を防ぐ
      setKeyboardHeight(diff > 80 ? diff : 0);
    };

    vv.addEventListener("resize", handleResize);
    vv.addEventListener("scroll", handleResize);
    // 初回チェックを次フレームに遅延してlintルール準拠
    const rafId = requestAnimationFrame(handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      vv.removeEventListener("resize", handleResize);
      vv.removeEventListener("scroll", handleResize);
      setKeyboardHeight(0);
    };
  }, [isOpen]);

  // シートが閉じている時はキーボード高さを0として扱う
  const effectiveKeyboardHeight = isOpen ? keyboardHeight : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className={`fixed inset-0 flex items-end md:items-center justify-center ${elevated ? "z-[60]" : "z-50"}`}>
          <motion.div
            className="absolute inset-0 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            tabIndex={-1}
            onTap={onClose}
          />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel ?? title ?? "ダイアログ"}
            tabIndex={-1}
            className="relative w-full max-w-lg bg-surface rounded-t-xl md:rounded-xl border border-border overflow-y-auto"
            style={{
              maxHeight: !isTablet && effectiveKeyboardHeight > 0
                ? `calc(100dvh - ${effectiveKeyboardHeight}px - 40px)`
                : "80dvh",
              marginBottom: !isTablet && effectiveKeyboardHeight > 0
                ? `${effectiveKeyboardHeight}px`
                : 0,
            }}
            initial={{ y: "100%" }}
            animate={{ y: 0, transition: { type: "spring", damping: 25, stiffness: 300 } }}
            exit={{ y: "100%", transition: { type: "tween", duration: 0.18, ease: "easeIn" } }}
            drag={isTablet ? false : "y"}
            dragControls={dragControls}
            dragListener={false}
            dragSnapToOrigin
            dragConstraints={isTablet ? undefined : { top: 0, bottom: 0 }}
            dragElastic={isTablet ? undefined : 0.2}
            onDragEnd={isTablet ? undefined : (_, info) => {
              if (info.offset.y > 100) onClose();
            }}
          >
            <div className="sticky top-0 z-10 bg-surface rounded-t-xl pt-3 pb-2 px-4">
              <div
                className="mx-auto -mt-3 mb-1 flex h-5 w-24 touch-none items-center justify-center md:hidden"
                onPointerDown={(event) => dragControls.start(event)}
                aria-hidden="true"
              >
                <div className="h-1 w-10 rounded-full bg-border-strong" />
              </div>
              {title && (
                <h2 className="text-lg font-bold text-foreground [overflow-wrap:anywhere]">{title}</h2>
              )}
            </div>
            <div className="px-4 pb-[max(2rem,env(safe-area-inset-bottom))]">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

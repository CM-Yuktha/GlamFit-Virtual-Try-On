"use client";

import React, { useEffect, useRef , useState} from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function Gallery() {
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [photoTaken, setPhotoTaken] = useState(false);

  useEffect(() => {
    if (!galleryRef.current) return;

    const cards = gsap.utils.toArray<HTMLLIElement>(
      galleryRef.current.querySelectorAll(".cards li")
    );

    let iteration = 0;
    const spacing = 0.1;
    //const snap = gsap.utils.snap(spacing);
    const seamlessLoop = buildSeamlessLoop(cards, spacing);

    const scrub = gsap.to(seamlessLoop, {
      totalTime: 0,
      duration: 0.5,
      ease: "power3",
      paused: true,
    });

    const trigger = ScrollTrigger.create({
      trigger: galleryRef.current,
      start: 0,
      end: "+=3000",
      pin: ".gallery",
      onUpdate(self) {
        const progress = (iteration + self.progress) * seamlessLoop.duration();
        scrubTo(progress);
      },
    });

    function wrapForward() {
      iteration++;
    }

    function wrapBackward() {
      iteration--;
      if (iteration < 0) {
        iteration = cards.length - 1;
      }
    }

    function scrubTo(totalTime: number) {
      const duration = seamlessLoop.duration();
      let newIteration = Math.floor(totalTime / duration);
      let progress = (totalTime % duration) / duration;

      if (progress < 0) {
        newIteration -= 1;
        progress += 1;
      }

      iteration = newIteration;
      scrub.vars.totalTime = totalTime;
      scrub.invalidate().restart();
    }

    const nextBtn = galleryRef.current.querySelector<HTMLButtonElement>(".next");
    const prevBtn = galleryRef.current.querySelector<HTMLButtonElement>(".prev");

    nextBtn?.addEventListener("click", () => {
      const currentTime = scrub.vars.totalTime as number;
      scrubTo(currentTime + spacing);
    });

    prevBtn?.addEventListener("click", () => {
      const currentTime = scrub.vars.totalTime as number;
      scrubTo(currentTime - spacing);
    });

    // fade in effect
    gsap.to("img", { opacity: 1, delay: 0.1 });

    return () => {
      trigger.kill();
      scrub.kill();
    };
  }, []);

  const startCamera = async () => {
    setCameraActive(true);
    setPhotoTaken(false);
    if (videoRef.current) {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      videoRef.current.srcObject = stream;
      videoRef.current.play();

      // Auto-take photo after 10 seconds
      setTimeout(() => {
        takePhoto();
      }, 10000);
    }
  };

  const takePhoto = () => {
    if (!videoRef.current) return;

    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/png");

    console.log("Photo taken:", dataUrl); // You can send this to backend or display it
    setPhotoTaken(true);
    stopCamera();
  };

  const stopCamera = () => {
    setCameraActive(false);
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  return (
    <div ref={galleryRef} className="gallery relative w-full h-screen">
      <ul className="cards absolute w-56 h-72 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
        {[1, 2, 3, 4, 5, 1, 2, 3, 4, 5].map((num, i) => (
          <li
            key={i}
            className="absolute top-0 left-0 w-56 h-72 rounded-xl flex items-center justify-center"
          >
            <img
              src={`dresses/dress${num}.png`}
              alt={`dress ${num}`}
              className="max-w-[90%] opacity-0 rounded-lg"
            />
          </li>
        ))}
      </ul>

      {/* Camera card */}
      <div className="absolute bottom-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
        <button
          onClick={startCamera}
          className="px-6 py-3 rounded-xl bg-green-600 hover:bg-green-500 transition shadow-lg border border-green-400"
        >
          {cameraActive ? "Camera On..." : "Open Camera"}
        </button>
        {cameraActive && (
          <video
            ref={videoRef}
            className="w-64 h-48 rounded-xl border-4 border-green-400 shadow-lg mt-2 object-cover"
          />
        )}
        {photoTaken && <p className="mt-2 text-green-300 font-semibold">Photo Taken!</p>}
      </div>
      <div className="actions absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-4">
        <button className="prev px-6 py-2 rounded-full bg-gray-900 border border-gray-400 text-white hover:scale-105 transition">
          Prev
        </button>
        <button className="next px-6 py-2 rounded-full bg-gray-900 border border-gray-400 text-white hover:scale-105 transition">
          Next
        </button>
      </div>
    </div>
  );
}

// Fully TS-safe seamless loop
function buildSeamlessLoop(items: HTMLElement[], spacing: number) {
  const overlap = Math.ceil(1 / spacing);
  const rawSequence = gsap.timeline({ paused: true });

  gsap.set(items, { xPercent: 400, opacity: 0, scale: 0 });

  for (let i = 0; i < items.length + overlap * 2; i++) {
    const index = i % items.length;
    const item = items[index];
    const time = i * spacing;

    rawSequence
      .fromTo(
        item,
        { scale: 0, opacity: 0 },
        { scale: 1, opacity: 1, zIndex: 100, duration: 0.5, yoyo: true, repeat: 1, ease: "power1.in", immediateRender: false },
        time
      )
      .fromTo(
        item,
        { xPercent: 400 },
        { xPercent: -400, duration: 1, ease: "none", immediateRender: false },
        time
      );
  }

  const seamlessLoop = gsap.timeline({ paused: true, repeat: -1 });
  seamlessLoop.to(rawSequence, { time: rawSequence.duration(), duration: rawSequence.duration(), ease: "none" });

  return seamlessLoop;
}

"use client";
import React from "react";
import { ContainerScroll } from "../UI/container-scroll-animation";
import Image from "next/image";
import { Montserrat } from "next/font/google";

const alata = Montserrat({
  weight: "800",
  subsets: ["latin"],
  display: "swap",
});
export function ScrollDemo() {
  return (
    <div className="h-[60rem] md:h-[65rem] flex flex-col items-center justify-center relative p-2 md:p-20">
      <ContainerScroll
        titleComponent={
          <>
            <h1 className="text-4xl font-semibold text-white flex flex-col items-center justify-center" >
              Unleash the power of <br />
              <span className="text-4xl md:text-[6rem] font-bold mt-1 leading-none">
                <span
                  className={`text-purple-300 font-extrabold ${alata.className}`}
                >
                  Virtual
                </span>{" "}
                <span
                  className={`text-purple-500 font-extrabold ${alata.className}`}
                >
                  Try
                </span>{" "}
                <span
                  className={`text-pink-500 font-extrabold ${alata.className}`}
                >
                  On
                </span>
              </span>
            </h1>
          </>
        }
      >
        <Image
          src="/scroll.png"
          alt="hero"
          height={720}
          width={1400}
          className="mx-auto rounded-2xl object-cover h-full object-left-top"
          draggable={false}
        />
      </ContainerScroll>
    </div>
  );
}
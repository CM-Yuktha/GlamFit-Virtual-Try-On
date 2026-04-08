import React from "react";
import Link from "next/link";
import Image from "next/image";
import { FaArrowCircleRight } from "react-icons/fa";
import { Montserrat } from "next/font/google";
const alata = Montserrat({
    weight: "800",
    subsets: ["latin"],
    display: "swap",
});
export function IntroDemo() {
    return(
    <div className="flex justify-center sm:justify-between items-center flex-col sm:flex-row">
        <Image
        className="z-10 h-[] w-[300px] sm:h-[500px] sm:w-[500px] animate-float"
        src="/logo.png" alt="Logo"  width="500" height="500" />
        <div className="h-auto flex justify-center flex-col gap-[4rem] items-center px-4 ">
            <div className="text-10xl md:text-[4rem] text-center sm:text-left  mx-auto font-medium text-neutral-400 z-10">
                <p className={`${alata.className} font-extrabold mb-4`}> 
                    &quot;Design Your Style :</p>
                <span className={`text-purple-300 font-extrabold ${alata.className}`}>
                    Virtual Try
                </span>{" "}
                <span className={`text-purple-500 font-extrabold ${alata.className}`}>
                    Ons
                </span>{" "}
                <span className={`text-pink-500 font-extrabold ${alata.className}`}>
                    Simplified &quot;
                </span>
            </div>
            <div className="flex justify-center text-start md:flex-row gap-20 flex-row sm:flex-row">
                <Link href="/loginsignup">
                    <button className="flex gap-3 cursor-pointer text-white font-semibold bg-gradient-to-r from-gray-800 to-black px-7 py-[0.95rem] rounded-full border border-gray-600 hover:scale-105 duration-200 hover:border-gray-800 hover:from-red-700 hover:to-purple-600 z-10">
                        <FaArrowCircleRight className="text-3xl" />
                    </button>
                </Link>
                <Link href="/select">
                <button className="flex gap-3 cursor-pointer text-white font-semibold bg-gradient-to-r from-gray-800 to-black px-7 py-[0.95rem] rounded-full border border-gray-600 hover:scale-105 duration-200 hover:text-white hover:border-gray-800 hover:from-purple-700 hover:to-red-600 z-10 text-2xl" >
                    Try Now
                </button>
                </Link>
            </div>
        </div>

    </div>
        
    );
}
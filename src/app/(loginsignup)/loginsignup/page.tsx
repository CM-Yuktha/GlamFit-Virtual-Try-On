"use client";
import React, { useEffect, useState } from "react";
import ElectricCard from "@/components/UI/ElecCard";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSnowPreset } from "@tsparticles/preset-snow";
import Link from "next/link";
import { FaArrowCircleLeft } from "react-icons/fa";


export default function LoginSignupPage() {
  const [init, setInit] = useState(false);
  const [isLogin, setIsLogin] = useState(true);

  useEffect(() => {
    initParticlesEngine(async (engine) => {
      await loadSnowPreset(engine);
    }).then(() => {
      setInit(true);
    });
  }, []);

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-black overflow-hidden">
      <div className="flex justify-center text-start md:flex-row gap-20 flex-row sm:flex-row">
                      <Link href="/">
                          <button className="  fixed top-38 left-150 flex gap-3 cursor-pointer text-white font-semibold bg-gradient-to-r from-gray-800 to-black px-4 py-[0.70rem] rounded-full border border-gray-600 hover:scale-105 duration-200 hover:border-gray-800 hover:from-red-700 hover:to-purple-600 z-10">
                              <FaArrowCircleLeft className="text-3xl" />
                          </button>
                      </Link>
                  </div>
      {/* Snow particle background */}
      {init && (
        <Particles
          id="tsparticles"
          options={{
            preset: "snow",
            background: {
              color: { value: "#191a1eff" },
              opacity: 0,
            },
            fpsLimit: 120,
            fullScreen: {
              enable: true,
              zIndex: 0,
            },
          }}
        />
      )}

      {/* Overlay gradient */}
      <div className="absolute pointer-events-none inset-0 bg-black [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black)]" />

      {/* ElectricCard */}
      <section className="relative z-10 py-0">
        <ElectricCard>
          <div className="flex flex-col px-12 pt-12 pb-4 h-full">
            <div className="relative px-4 py-2 text-2xl font-medium uppercase rounded-lg text-white/100 bg-white/0 backdrop-blur-md text-center">
              {isLogin ? "Login" : "Sign Up"}
            </div>

            <form className="flex flex-col gap-4">
              {!isLogin && (
                <input
                  type="text"
                  placeholder="Full Name"
                  className="w-full px-4 py-3 rounded-lg bg-white/5 text-white placeholder-gray-400 border border-purple-500/50 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500 transition"
                />
              )}

              <input
                type="email"
                placeholder="Email"
                className="w-full px-4 py-3 rounded-lg bg-white/5 text-white placeholder-gray-400 border border-purple-500/50 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500 transition"
              />
              <input
                type="password"
                placeholder="Password"
                className="w-full px-4 py-3 rounded-lg bg-white/5 text-white placeholder-gray-400 border border-purple-500/50 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500 transition"
              />
              {!isLogin && (
                <input
                  type="password"
                  placeholder="Confirm Password"
                  className="w-full px-4 py-3 rounded-lg bg-white/5 text-white placeholder-gray-400 border border-purple-500/50 focus:outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-500 transition"
                />
              )}

              <button
                type="submit"
                className="mt-4 py-3 rounded-lg font-semibold bg-gradient-to-r from-purple-600 to-pink-600 hover:from-pink-600 hover:to-purple-600 transition-transform duration-300 hover:scale-105 shadow-lg shadow-pink-500/30"
              >
                {isLogin ? "Log In" : "Create Account"}
              </button>
            </form>

            {/* Toggle link */}
            <p className="text-center text-sm text-gray-400 mt-4">
              {isLogin ? (
                <>
                  Don’t have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setIsLogin(false)}
                    className="text-pink-400 hover:underline"
                  >
                    Sign Up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setIsLogin(true)}
                    className="text-purple-400 hover:underline"
                  >
                    Log In
                  </button>
                </>
              )}
            </p>
          </div>
        </ElectricCard>
      </section>
    </main>
  );
}

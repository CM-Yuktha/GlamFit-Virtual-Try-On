"use client";
import SnowBackground from "@/components/backgrounds/snowbackground";
import LoopGallery from "@/components/gallery/LoopGallery";

export default function TryOnPage(){
    return(
        <SnowBackground>
            <div>
              <LoopGallery />  
            </div>

        </SnowBackground>
    )
}
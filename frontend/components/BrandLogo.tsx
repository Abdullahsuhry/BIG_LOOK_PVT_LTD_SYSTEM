"use client";

interface BrandLogoProps {
  className?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  lightText?: boolean;
  orientation?: "horizontal" | "vertical";
}

export default function BrandLogo({ 
  className = "", 
  size = "md", 
  showText = true,
  lightText = true,
  orientation = "horizontal"
}: BrandLogoProps) {
  const sizeConfig = {
    xs: { box: "w-7 h-7", img: 28, textTitle: "text-sm", textSub: "text-[9px]" },
    sm: { box: "w-9 h-9", img: 36, textTitle: "text-base", textSub: "text-[10px]" },
    md: { box: "w-12 h-12", img: 48, textTitle: "text-xl", textSub: "text-[10px]" },
    lg: { box: "w-16 h-16", img: 64, textTitle: "text-2xl", textSub: "text-xs" },
    xl: { box: "w-24 h-24", img: 96, textTitle: "text-3xl", textSub: "text-sm" },
  }[size];

  const isVertical = orientation === "vertical";

  return (
    <div className={`flex ${isVertical ? "flex-col items-center text-center space-y-3" : "items-center space-x-3.5"} ${className}`}>
      {/* Official Rounded Hexagon Shield Brand Icon */}
      <div 
        className={`${sizeConfig.box} relative overflow-hidden rounded-2xl border-2 border-gold-400/80 shadow-lg bg-red-600 p-0.5 shrink-0 transition-transform duration-300 hover:scale-105 flex items-center justify-center`}
        title="BIG LOOK PVT LTD"
      >
        <img
          src="/logo.png"
          alt="BIG LOOK PVT LTD"
          className="w-full h-full object-contain rounded-xl"
          width={sizeConfig.img}
          height={sizeConfig.img}
        />
      </div>

      {showText && (
        <div className="leading-tight">
          <div className={`flex items-center space-x-1.5 ${isVertical ? "justify-center" : ""}`}>
            <span className={`font-black tracking-wider uppercase font-serif ${sizeConfig.textTitle} ${lightText ? "text-white" : "text-navy-950"}`}>
              BIG LOOK
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-gold-400/20 text-gold-500 font-extrabold border border-gold-400/40">
              PVT LTD
            </span>
          </div>
          <p className={`${sizeConfig.textSub} uppercase tracking-widest font-semibold ${lightText ? "text-slate-400" : "text-slate-500"} ${isVertical ? "mt-0.5" : ""}`}>
            Manufacturing &bull; Island Distribution
          </p>
        </div>
      )}
    </div>
  );
}


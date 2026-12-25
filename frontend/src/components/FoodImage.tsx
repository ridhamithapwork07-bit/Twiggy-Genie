import React, { useState } from "react";
import { Utensils } from "lucide-react";

interface FoodImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClass?: string;
  eager?: boolean;
}

export const FoodImage: React.FC<FoodImageProps> = ({
  src,
  alt,
  className = "",
  aspectClass = "",
  eager = false,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-peach/60 text-coral-dark ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setFailed(true)}
      className={`object-cover ${aspectClass} ${className}`}
    />
  );
};

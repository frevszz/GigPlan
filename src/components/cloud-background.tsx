import Image from "next/image";

const clouds = [
  {
    src: "/image/assets/cloud1.svg",
    className: "top-[57px] -left-[265px]",
    width: 430,
  },
  {
    src: "/image/assets/cloud2.svg",
    className: "top-[307px] -left-[140px]",
    width: 330,
  },
  {
    src: "/image/assets/cloud1.svg",
    className: "top-[733px] -left-[72px] max-[760px]:top-auto max-[760px]:bottom-0",
    width: 430,
  },
  {
    src: "/image/assets/cloud1.svg",
    className: "top-[50px] right-[5px] max-[760px]:-right-[285px]",
    width: 430,
  },
  {
    src: "/image/assets/cloud2.svg",
    className: "top-[470px] -right-[70px]",
    width: 330,
  },
  {
    src: "/image/assets/cloud1.svg",
    className: "right-[35px] top-[830px] max-[760px]:top-auto max-[760px]:bottom-0",
    width: 430,
  },
];

export default function CloudBackground() {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden max-[760px]:hidden"
      aria-hidden="true"
    >
      {clouds.map(({ src, className, width }) => (
        <Image
          key={className}
          className={`absolute h-auto opacity-90 ${className}`}
          src={src}
          alt=""
          width={width}
          height={src.includes("cloud1") ? 154 : 142}
        />
      ))}
    </div>
  );
}

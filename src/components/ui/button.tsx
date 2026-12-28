import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-[#4f46e5] text-white hover:bg-[#4338ca]",
  outline: "border border-[#64748b] bg-white text-[#0f172a] hover:bg-[#f8fafc]",
  card: "border border-[#dbe4ef] bg-white text-[#0f172a] hover:bg-[#f1f5f9]",
  tab: "border border-[#64748b] bg-white text-[#475569] hover:bg-[#f8fafc]",
  "tab-active": "border border-[#64748b] bg-[#eef2ff] text-[#3730a3]",
  danger: "bg-transparent text-[#64748b] hover:bg-[#fef2f2] hover:text-[#b91c1c]",
  ghost: "bg-white text-[#0f172a] hover:bg-[#f8fafc]",
  selected: "bg-[#f1f5f9] text-[#0f172a]",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
};

export default function Button({
  className = "",
  type = "button",
  variant = "ghost",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#a5b4fc] disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      type={type}
      {...props}
    />
  );
}

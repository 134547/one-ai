export const LOGO_URL =
  'https://images.fillout.com/orgid-921176/flowpublicid-3knurjg3df/widgetid-default/vfB7JBarZKdDn1L6W5yNDY/pasted-image-1794375523143-5hyiean6.png';

export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <img
      src={LOGO_URL}
      alt="ONE AI"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 rounded-[22%] object-cover shadow-md"
    />
  );
}

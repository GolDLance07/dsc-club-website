import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { isSupabaseConfigured, fetchSupabaseGalleryItems } from "@/lib/supabase";
import { useReducedMotion } from "motion/react";
import { Navbar } from "@/components/sections/Navbar";
import { FooterSection } from "@/components/sections/FooterSection";
import { X, ZoomIn, Camera } from "lucide-react";
import hackathonImg from "@/assets/event-hackathon.jpg";
import workshopImg from "@/assets/event-workshop.jpg";
import talkImg from "@/assets/event-talk.jpg";
import teamImg from "@/assets/event-team.jpg";
import { SpinGallery } from "@/components/gallery/SpinGallery";
import { SectionLabel } from "@/components/site/Editorial";
import { ScrollAway } from "@/components/site/scroll";
import { ModalPortal } from "@/components/ui/modal-portal";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";

export const Route = createFileRoute("/gallery")({
  head: () => ({
    meta: [
      { title: "Gallery — DSC Club VITB" },
      {
        name: "description",
        content:
          "Photos from DSC Club VITB hackathons, tech talks, workshops and team sessions at VIT Bhopal.",
      },
      { property: "og:title", content: "Gallery — DSC Club VITB" },
      { property: "og:description", content: "Moments from DataHacks, bootcamps and tech talks." },
    ],
  }),
  component: Gallery,
});

const photos = [
  {
    img: hackathonImg,
    tag: "DataHacks '25 Main Stage",
    category: "HACKATHON",
    span: "col-span-1 md:col-span-2 md:row-span-2",
  },
  {
    img: workshopImg,
    tag: "PyTorch Deep Learning Lab",
    category: "BOOTCAMP",
    span: "col-span-1 md:col-span-1 md:row-span-1",
  },
  {
    img: talkImg,
    tag: "AI Platforms Keynote",
    category: "TECH TALK",
    span: "col-span-1 md:col-span-1 md:row-span-1",
  },
  {
    img: teamImg,
    tag: "Core Developer Sprint",
    category: "TEAM",
    span: "col-span-1 md:col-span-2 md:row-span-1",
  },
  {
    img: workshopImg,
    tag: "Neural Networks Setup",
    category: "LAB SESSION",
    span: "col-span-1 md:col-span-1 md:row-span-2",
  },
  {
    img: talkImg,
    tag: "Industry Telemetry Meetup",
    category: "COMMUNITY",
    span: "col-span-1 md:col-span-1 md:row-span-1",
  },
  {
    img: hackathonImg,
    tag: "Campus Datathon Sprint",
    category: "HACKATHON",
    span: "col-span-1 md:col-span-1 md:row-span-1",
  },
  {
    img: teamImg,
    tag: "Onboarding Keynote Celebration",
    category: "ANNUAL REVEAL",
    span: "col-span-1 md:col-span-1 md:row-span-1",
  },
];

function Gallery() {
  const [livePhotos, setLivePhotos] = useState(photos);
  const [activePhoto, setActivePhoto] = useState<number | null>(null);
  const lightboxPhoto = activePhoto !== null ? livePhotos[activePhoto] : undefined;
  const reduce = useReducedMotion();
  const lightboxRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(Boolean(lightboxPhoto), lightboxRef, { onClose: () => setActivePhoto(null) });

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    fetchSupabaseGalleryItems(true)
      .then((items) => {
        if (items.length > 0) {
          setLivePhotos(
            items.map((item) => ({
              img: item.imageUrl,
              tag: item.title,
              category: item.category,
              span: item.span || "col-span-1 md:col-span-1 md:row-span-1",
            }))
          );
        }
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="min-h-screen bg-transparent text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900">
      <Navbar />

      <main className="relative">
        {/* Header Section */}
        <header className="pt-16 sm:pt-24 pb-8 sm:pb-10 px-4 sm:px-8 max-w-7xl mx-auto">
          <div className="pb-8 border-b-2 border-slate-900 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <ScrollAway>
              <SectionLabel num="05">MEDIA ARCHIVE &amp; TELEMETRY</SectionLabel>
              <h1 className="mt-4 font-display text-[2.75rem] leading-[0.95] sm:text-7xl lg:text-8xl font-bold uppercase tracking-tighter text-slate-900">
                VISUAL DOSSIER
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-4 max-w-xl leading-relaxed">
                Photographic archives from 36-hour hackathons, hardware bootcamps, and technical
                keynotes across campus.
              </p>
            </ScrollAway>

            <div className="self-start lg:self-auto flex items-center gap-2 text-xs font-mono text-slate-600 border border-slate-300 px-4 py-2 rounded-full">
              <Camera className="size-3.5 text-wb-blue" aria-hidden="true" />
              <span>{livePhotos.length} ARCHIVED RECORDS</span>
            </div>
          </div>
        </header>

        {/* Spinning 3D gallery (scroll / drag); grid fallback under reduced motion */}
        {!reduce ? (
          <SpinGallery photos={livePhotos} onOpen={(i) => setActivePhoto(i)} />
        ) : (
        <div className="px-4 sm:px-8 pb-20 max-w-7xl mx-auto">
        {/* Gallery Grid */}
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-6 auto-rows-[240px]">
          {livePhotos.map((item, idx) => (
            <li key={idx} className={item.span}>
            <button
              type="button"
              onClick={() => setActivePhoto(idx)}
              aria-label={`Open photo: ${item.tag}`}
              className={`group relative block w-full h-full text-left rounded-3xl overflow-hidden border border-slate-200/90 bg-slate-100 cursor-pointer hover:border-blue-500 hover:shadow-[0_12px_35px_rgba(0,82,204,0.12)] hover:-translate-y-1 transition-all duration-300 ease-out focus:outline-none focus-visible:ring-4 focus-visible:ring-wb-blue`}
            >
              <img
                src={item.img}
                alt=""
                className="w-full h-full object-cover filter brightness-95 group-hover:scale-105 transition-transform duration-700 ease-out"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/20 to-transparent opacity-75 group-hover:opacity-90 transition-opacity" />

              {/* Tag & Action */}
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between z-10">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-md border border-white/20 bg-slate-900/80 text-[9px] font-mono text-blue-300 uppercase tracking-widest backdrop-blur-md mb-1.5">
                    {item.category}
                  </span>
                  <p className="text-sm sm:text-base font-bold text-white group-hover:text-blue-200 transition-colors">
                    {item.tag}
                  </p>
                </div>

                <div className="size-8 rounded-full border border-white/30 bg-slate-900/60 flex items-center justify-center text-white group-hover:bg-wb-blue group-hover:border-wb-blue transition-all shrink-0 shadow-sm">
                  <ZoomIn className="size-3.5" />
                </div>
              </div>
            </button>
            </li>
          ))}
        </ul>
        </div>
        )}
      </main>

      <FooterSection />

      {/* Lightbox Modal */}
      {lightboxPhoto && (
        <ModalPortal>
        <div
          data-lenis-prevent
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
          onClick={() => setActivePhoto(null)}
        >
          <div
            ref={lightboxRef}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxPhoto.tag}
            className="relative max-w-4xl w-full max-h-[85vh] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivePhoto(null)}
              aria-label="Close lightbox"
              className="absolute top-4 right-4 z-10 size-10 rounded-full border border-slate-200 bg-white/90 text-slate-700 hover:text-slate-950 hover:bg-white transition-colors cursor-pointer shadow-sm flex items-center justify-center"
            >
              <X className="size-5" />
            </button>

            <img
              src={lightboxPhoto.img}
              alt={lightboxPhoto.tag}
              className="w-full h-auto max-h-[75vh] object-contain rounded-2xl"
            />

            <div className="p-4 flex items-center justify-between font-mono text-xs text-slate-600">
              <span className="text-slate-900 font-bold">{lightboxPhoto.tag}</span>
              <span className="text-wb-blue font-semibold">{lightboxPhoto.category}</span>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}

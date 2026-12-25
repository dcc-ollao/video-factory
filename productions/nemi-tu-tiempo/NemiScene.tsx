import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, useCurrentFrame } from "remotion";
import { ramp } from "../../src/animation/motion";
import { brandFont } from "../../src/components/BrandFonts";
import { useStage } from "../../src/components/Stage";
import { brandAssetUrl, VisualAsset } from "../../src/components/VisualAsset";
import type { SceneProps } from "../../src/compositions/scenes/types";

const green = "#003629";
const paper = "#faf9f4";
const ink = "#1b1c19";
const grain = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='192' height='192'%3E%3Cfilter id='grain'%3E%3CfeTurbulence baseFrequency='.76' numOctaves='3' stitchTiles='stitch' type='fractalNoise'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23grain)' opacity='.6'/%3E%3C/svg%3E")`;

function Texture({ opacity = 0.2 }: { opacity?: number }) {
  return (
    <AbsoluteFill
      aria-hidden
      style={{
        pointerEvents: "none",
        backgroundImage: grain,
        mixBlendMode: "soft-light",
        opacity,
      }}
    />
  );
}

function ClinicPlate({
  frame,
  duration,
  portrait,
}: {
  frame: number;
  duration: number;
  portrait: boolean;
}) {
  const t = frame / duration;
  const drift = portrait ? -t : t;
  const prefix = portrait ? "portrait" : "chair";
  const paint = (id: string) => `url(#${prefix}-${id})`;
  return (
    <svg
      aria-hidden
      viewBox="0 0 1080 1920"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    >
      <defs>
        <linearGradient id={`${prefix}-wall`} x1="0" x2="1" y1="0" y2=".7">
          <stop stopColor="#49675f" />
          <stop offset=".53" stopColor="#233c32" />
          <stop offset="1" stopColor="#101f19" />
        </linearGradient>
        <linearGradient id={`${prefix}-window`} x1="0" x2="1" y1=".12" y2="1">
          <stop stopColor="#e5eada" />
          <stop offset=".48" stopColor="#bbcbb4" />
          <stop offset="1" stopColor="#647f72" />
        </linearGradient>
        <linearGradient id={`${prefix}-floor`} x1=".14" x2=".9" y1="0" y2=".89">
          <stop stopColor="#5a695b" />
          <stop offset="1" stopColor="#1d3027" />
        </linearGradient>
        <radialGradient id={`${prefix}-beam`}>
          <stop stopColor="#d9e4c5" stopOpacity=".55" />
          <stop offset="1" stopColor="#c2d2bc" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${prefix}-shadow`}>
          <stop stopColor="#101a16" stopOpacity=".74" />
          <stop offset="1" stopColor="#101a16" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${prefix}-chrome`} x1="0" x2="1" y1="0" y2=".8">
          <stop stopColor="#dce8d4" />
          <stop offset=".32" stopColor="#a6b59d" />
          <stop offset=".66" stopColor="#526b5f" />
          <stop offset="1" stopColor="#172f26" />
        </linearGradient>
        <linearGradient
          id={`${prefix}-upholstery`}
          x1=".1"
          x2=".75"
          y1="0"
          y2="1"
        >
          <stop stopColor="#d0ddd0" />
          <stop offset=".31" stopColor="#92a895" />
          <stop offset=".74" stopColor="#4b695a" />
          <stop offset="1" stopColor="#2c453a" />
        </linearGradient>
        <linearGradient id={`${prefix}-skin`} x1="0" x2="1" y1=".1" y2=".7">
          <stop stopColor="#e0b393" />
          <stop offset=".35" stopColor="#a57960" />
          <stop offset=".68" stopColor="#624f40" />
          <stop offset="1" stopColor="#2e3730" />
        </linearGradient>
        <linearGradient id={`${prefix}-scrubs`} x1="0" x2="1" y1=".25" y2=".8">
          <stop stopColor="#9cab9c" />
          <stop offset=".32" stopColor="#546e65" />
          <stop offset="1" stopColor="#152a23" />
        </linearGradient>
        <linearGradient id={`${prefix}-hair`} x1=".2" x2=".9" y1="0" y2=".7">
          <stop stopColor="#7d6f55" />
          <stop offset=".4" stopColor="#3d3b2f" />
          <stop offset="1" stopColor="#141f1b" />
        </linearGradient>
        <filter
          id={`${prefix}-light`}
          x="-50%"
          y="-50%"
          width="200%"
          height="200%"
        >
          <feGaussianBlur stdDeviation="36" />
        </filter>
      </defs>
      <rect width="1080" height="1920" fill="#253e32" />
      <g transform={`translate(${drift * 43 - 29} ${drift * -22}) scale(1.06)`}>
        <path d="M-70 -60H1190V1290L-70 1510Z" fill={paint("wall")} />
        <path
          d="M-70 1510L330 1200L1190 1190V2030H-70Z"
          fill={paint("floor")}
        />
        <path d="M-80 78L329 238V1211L-80 1450Z" fill="#13362c" />
        <path d="M-80 109L308 264V1189L-80 1401Z" fill={paint("window")} />
        <path
          d="M88 175L96 1291M217 224L220 1230M-82 638L314 699"
          stroke="#24473c"
          strokeWidth="9"
          opacity=".63"
        />
        <path
          d="M-80 852Q75 684 304 875V1189L-80 1401Z"
          fill="#526e5f"
          opacity=".21"
          filter={paint("light")}
        />
        <path
          d="M321 236L325 1207L1095 1196M327 1172L1095 1162"
          fill="none"
          stroke="#859789"
          strokeWidth="3"
          opacity=".36"
        />
        <path
          d="M358 1210L5 1920M376 1210L520 1920M430 1210L1016 1920M-30 1650L1130 1479"
          fill="none"
          stroke="#b9c4b0"
          strokeWidth="2"
          opacity=".14"
        />
        <path
          d="M342 1235L-130 1690L293 1970L895 1515Z"
          fill={paint("beam")}
          opacity=".48"
          filter={paint("light")}
        />
        <path d="M830 1150V845L1110 824V1176Z" fill="#324a3e" />
        <path d="M815 845L1110 817V842L815 867Z" fill="#a0ad9a" opacity=".6" />
        <path
          d="M937 852V1157M1012 842V1164M829 930L1109 922"
          fill="none"
          stroke="#151f19"
          opacity=".55"
          strokeWidth="3"
        />
        <ellipse
          cx={portrait ? 509 : 381}
          cy="782"
          rx="443"
          ry="739"
          fill={paint("beam")}
          opacity=".67"
          transform="rotate(-17 381 782)"
        />
      </g>
      {portrait ? (
        <g
          transform={`translate(${t * -32} ${t * -36}) scale(${1 + t * 0.034})`}
        >
          <path
            d="M750 419C855 431 912 524 914 635C915 707 887 757 850 797C864 748 784 717 741 657Z"
            fill={paint("hair")}
          />
          <path
            d="M722 710C690 790 729 862 788 911L929 973C1006 1027 1054 1131 1095 1234L1170 1540L1142 1920H92L102 1539L198 1208C230 1091 314 1012 418 982L532 942C566 915 581 875 585 807Z"
            fill={paint("scrubs")}
          />
          <path
            d="M575 800C599 849 576 906 549 937C554 980 606 1036 657 1075C727 1023 772 968 781 907C730 858 707 813 719 750Z"
            fill={paint("skin")}
          />
          <path
            d="M665 1082C612 1033 556 991 546 946L476 968C496 1016 533 1050 600 1101L617 1285L661 1293L657 1144C733 1096 778 1009 801 918L780 904C761 970 715 1043 665 1082Z"
            fill="#334f45"
          />
          <path
            d="M311 1093C276 1210 307 1359 301 1495M874 995C926 1101 930 1229 963 1320M666 1137L712 1519"
            fill="none"
            stroke="#171e1a"
            strokeOpacity=".34"
            strokeWidth="6"
          />
          <path
            d="M220 1186C246 1096 331 1022 418 982L534 942M556 974C587 1010 619 1035 650 1060"
            fill="none"
            stroke="#c7d4bd"
            strokeOpacity=".3"
            strokeWidth="5"
          />
          <path
            d="M529 444C569 378 665 347 752 384C825 416 849 490 828 576C819 624 788 658 772 709C757 759 718 790 664 816C617 839 567 860 526 833C500 817 495 794 496 761L478 748L484 725L469 713C463 707 465 696 471 684L491 647C500 631 502 615 500 600C494 568 500 499 529 444Z"
            fill={paint("skin")}
          />
          <path
            d="M500 605C507 575 520 544 550 525C603 494 631 491 659 455C658 511 676 551 714 572C747 591 755 602 756 640C781 624 812 598 824 550C852 462 813 393 753 365C666 325 572 358 528 417C499 457 464 547 500 605Z"
            fill={paint("hair")}
          />
          <path
            d="M702 590C728 567 753 577 755 612C754 645 741 674 713 681C697 686 692 672 698 654"
            fill={paint("skin")}
          />
          <path
            d="M717 613Q749 594 731 639L719 653M497 622Q523 610 550 622M505 634Q525 643 540 633M478 749Q497 751 510 746"
            fill="none"
            stroke="#382c25"
            strokeWidth="4"
            strokeLinecap="round"
            opacity=".77"
          />
          <path
            d="M500 595C496 542 520 467 578 422C641 373 728 367 768 394M506 561C540 487 619 458 673 421M518 547C557 490 633 472 684 425M531 536C582 494 640 480 695 432"
            fill="none"
            stroke="#bcaa84"
            strokeWidth="3"
            strokeLinecap="round"
            opacity=".36"
          />
          <path
            d="M523 446C499 494 490 555 500 596C503 627 490 652 474 680C461 705 465 712 480 721M500 769C496 800 506 821 528 835"
            fill="none"
            stroke="#efd2a9"
            strokeWidth="4"
            strokeOpacity=".53"
            strokeLinecap="round"
          />
          <circle cx="715" cy="673" r="7" fill="#d2c5a7" />
        </g>
      ) : (
        <g
          transform={`translate(${-t * 20} ${-t * 31}) scale(${1 + t * 0.054})`}
        >
          <ellipse
            cx="581"
            cy="1517"
            rx="408"
            ry="129"
            fill={paint("shadow")}
          />
          <path
            d="M842 1362L843 825Q853 787 820 758L684 674Q665 662 637 672L571 704"
            fill="none"
            stroke="#263a31"
            strokeWidth="25"
            strokeLinecap="round"
          />
          <path
            d="M844 1351L846 824Q853 786 818 759L681 676Q659 663 635 675L574 705"
            fill="none"
            stroke={paint("chrome")}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M563 688C605 687 623 713 597 731L529 757C502 764 473 746 476 728C480 715 530 691 563 688Z"
            fill={paint("chrome")}
          />
          <path
            d="M548 720C576 709 600 707 603 715C605 725 548 754 517 754C501 753 494 750 499 744Z"
            fill="#e8ebd6"
            opacity=".85"
          />
          <path
            d="M514 1332C526 1310 580 1300 619 1314L767 1375C793 1390 810 1438 793 1462L742 1507C729 1517 706 1523 684 1517L480 1456C452 1447 445 1419 464 1394Z"
            fill={paint("chrome")}
          />
          <path
            d="M483 1430L689 1494C709 1502 728 1497 744 1486L797 1445"
            fill="none"
            stroke="#b6c8af"
            strokeOpacity=".58"
            strokeWidth="5"
          />
          <path
            d="M548 1197Q571 1178 640 1193L697 1226L669 1400Q643 1428 600 1410L559 1394Z"
            fill={paint("chrome")}
          />
          <path
            d="M232 1247C263 1246 358 1220 393 1198L493 1123C520 1103 553 1099 587 1105L762 1127C814 1133 827 1172 792 1208C771 1230 751 1243 719 1251L448 1313C427 1318 381 1319 345 1310L219 1281C188 1272 202 1251 232 1247Z"
            fill={paint("chrome")}
          />
          <path
            d="M220 1240C249 1237 357 1207 392 1187L489 1118C517 1097 553 1095 583 1101L747 1114C774 1117 809 1128 811 1151C813 1180 782 1207 755 1214L443 1289C414 1296 373 1293 346 1288L218 1261C202 1257 204 1245 220 1240Z"
            fill={paint("upholstery")}
          />
          <path
            d="M229 1245L349 1268C381 1274 414 1274 439 1267L756 1197C782 1191 798 1178 805 1164"
            fill="none"
            stroke="#d4e1cb"
            strokeWidth="3"
            strokeOpacity=".49"
          />
          <path
            d="M559 1127L702 949C728 917 782 904 824 922L922 974Q949 996 934 1030L826 1184C812 1204 778 1208 745 1199L596 1163C574 1158 552 1145 559 1127Z"
            fill={paint("chrome")}
          />
          <path
            d="M561 1117L701 940C733 902 776 894 826 915L925 963C945 976 946 1004 925 1032L819 1162C801 1183 778 1179 751 1173L587 1146C565 1141 551 1131 561 1117Z"
            fill={paint("upholstery")}
          />
          <path
            d="M585 1125L716 954C742 921 777 914 817 933L912 980"
            fill="none"
            stroke="#e2ebd6"
            strokeOpacity=".57"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M866 927L892 895C914 869 959 875 984 894L1015 915C1043 939 1015 965 998 975L970 984C948 985 927 973 906 962Z"
            fill={paint("upholstery")}
          />
          <path
            d="M897 905Q924 882 959 900L1006 931"
            fill="none"
            stroke="#dce5d4"
            strokeOpacity=".66"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M495 1161Q495 1092 530 1073L621 1058"
            fill="none"
            stroke={paint("chrome")}
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M529 1068L629 1049Q646 1046 653 1060Q655 1073 638 1078L536 1093Q519 1097 516 1086Q515 1075 529 1068Z"
            fill={paint("upholstery")}
          />
        </g>
      )}
    </svg>
  );
}

function ClinicPhotograph({
  asset,
  productionId,
  progress,
  portrait,
}: {
  asset: NonNullable<SceneProps["asset"]>;
  productionId: string;
  progress: number;
  portrait: boolean;
}) {
  const x = 4 - (portrait ? 18 : 13) * progress;
  const y = 4 - (portrait ? 16 : 21) * progress;
  const scale = 1.028 + (portrait ? 0.032 : 0.047) * progress;
  // Feather into the upholstery before reaching its seams or silhouette.
  const foregroundMask = portrait
    ? "radial-gradient(ellipse 13% 8% at 74% 76%, #000 26%, transparent 96%)"
    : "radial-gradient(ellipse 17% 8% at 52% 80%, #000 26%, transparent 96%)";
  return (
    <>
      <AbsoluteFill
        style={{
          transform: `translate(${x}px, ${y}px) scale(${scale})`,
          transformOrigin: portrait ? "70% 34%" : "58% 58%",
        }}
      >
        <VisualAsset asset={asset} productionId={productionId} />
        {asset.kind === "image" && (
          <AbsoluteFill
            aria-hidden
            style={{
              maskImage: foregroundMask,
              transform: `translate(${8 * progress}px, ${6 * progress}px)`,
            }}
          >
            <VisualAsset asset={asset} productionId={productionId} />
          </AbsoluteFill>
        )}
      </AbsoluteFill>
      <AbsoluteFill
        aria-hidden
        style={{
          background: portrait
            ? "radial-gradient(ellipse 43% 34% at 15% 34%, #edd09a54 0%, #e0b98130 43%, transparent 96%)"
            : "radial-gradient(ellipse 43% 20% at 42% 56%, #f2dfb457 0%, #edd0a030 38%, transparent 97%)",
          mixBlendMode: "screen",
          opacity: portrait ? 0.26 : 0.32,
          transform: `translate(${24 * progress}px, ${-13 * progress}px)`,
        }}
      />
    </>
  );
}

function Clinic({
  scene,
  production,
  asset,
  frame,
  portrait,
}: SceneProps & { frame: number; portrait: boolean }) {
  const photoScrim = portrait
    ? "radial-gradient(ellipse 94% 24% at 15% 64%, #0b1d16a1 2%, #0b1d165c 58%, transparent 100%), linear-gradient(180deg, #10231a11 0%, transparent 42%, #0e201816 50%, #0e20188f 71%, #0e201869 100%)"
    : "radial-gradient(ellipse 93% 39% at 13% 19%, #0b211ab8 12%, #0b211a9d 43%, #10291b08 97%), linear-gradient(180deg, #0e1b1828 0%, #15291b3d 19%, #15291b16 49%, #10241b3d 100%)";
  const illustrationScrim = portrait
    ? "linear-gradient(180deg, #10251b15 0%, #06171000 36%, #071a13cc 74%, #071912 100%)"
    : "linear-gradient(180deg, #091a13fa 0%, #091a13e6 15%, #091a1338 43%, #091a1300 68%, #091a1399 100%)";
  return (
    <>
      {asset ? (
        <ClinicPhotograph
          asset={asset}
          productionId={production.id}
          progress={frame / scene.durationFrames}
          portrait={portrait}
        />
      ) : (
        <ClinicPlate
          frame={frame}
          duration={scene.durationFrames}
          portrait={portrait}
        />
      )}
      <AbsoluteFill
        style={{ background: asset ? photoScrim : illustrationScrim }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 51% 48%, transparent 31%, #081610${asset ? "32" : "7a"} 100%)`,
        }}
      />
      <Texture opacity={asset ? 0.16 : 0.32} />
    </>
  );
}

function TypeBlock({
  scene,
  brand,
  frame,
  style,
  size,
  delay = 2,
  copy = true,
  center = false,
}: SceneProps & {
  frame: number;
  style: CSSProperties;
  size: number;
  delay?: number;
  copy?: boolean;
  center?: boolean;
}) {
  const body = ramp(frame, delay + 18, delay + 43);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, ...style }}>
      <h1
        data-vf-text
        data-vf-safe
        style={{
          fontFamily: brandFont(brand, "display"),
          fontSize: size,
          fontWeight: 400,
          letterSpacing: "-.054em",
          lineHeight: 0.96,
          margin: 0,
          textAlign: center ? "center" : "left",
        }}
      >
        {scene.headline.map((line, index) => {
          const entry = ramp(frame, delay + index * 7, delay + 24 + index * 7);
          return (
            <span
              key={index}
              data-vf-fit="line"
              style={{
                display: "block",
                overflow: "hidden",
                padding: "0.10em 0.05em 0.04em 0",
                margin: "-0.10em 0 -0.04em",
              }}
            >
              <span
                style={{
                  display: "block",
                  opacity: entry,
                  transform: `translateY(${(1 - entry) * 105}%)`,
                }}
              >
                {line}
              </span>
            </span>
          );
        })}
      </h1>
      {copy && scene.copy && (
        <p
          data-vf-text
          data-vf-safe
          data-vf-fit
          style={{
            fontFamily: brandFont(brand, "mono"),
            fontSize: 38,
            fontWeight: 500,
            letterSpacing: "-.032em",
            lineHeight: 1.19,
            maxWidth: 700,
            margin: "30px 0 0",
            opacity: body,
            transform: `translateY(${(1 - body) * 18}px)`,
          }}
        >
          {scene.copy}
        </p>
      )}
    </div>
  );
}

function Rule({
  frame,
  color,
  style,
}: {
  frame: number;
  color: string;
  style: CSSProperties;
}) {
  const t = ramp(frame, 4, 37);
  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        width: 138,
        height: 2,
        background: color,
        transform: `scaleX(${t})`,
        transformOrigin: "left",
        opacity: 0.78,
        ...style,
      }}
    />
  );
}

function Agenda({
  frame,
  duration,
  asset,
  production,
}: SceneProps & { frame: number; duration: number }) {
  const entrance = ramp(frame, 10, 43);
  const zoom = ramp(frame, 43, duration - 9);
  const scale = 1.9 + zoom * 0.3;
  const officialCalendar = asset?.file === "agenda.webp";
  return (
    <>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 19% 15%, #fffdf4 8%, #eef0e7 69%, #dce7dc 100%)",
        }}
      />
      <Texture opacity={0.25} />
      <div
        style={{
          position: "absolute",
          top: 572,
          left: 88,
          width: 904,
          height: 862,
          translate: `0 ${(1 - entrance) * 104 - zoom * 23}px`,
          opacity: entrance,
        }}
      >
        {asset ? (
          <AbsoluteFill
            style={{
              overflow: "hidden",
              borderRadius: 26,
              boxShadow: "0 40px 94px #163c302b, 0 1px 2px #163c303b",
              background: paper,
            }}
          >
            <AbsoluteFill
              style={
                officialCalendar
                  ? {
                      left: 452 - 273 * scale,
                      width: 683,
                      height: 455,
                      transform: `scale(${scale})`,
                      transformOrigin: "top left",
                    }
                  : {
                      transform: `scale(${1 + zoom * 0.14})`,
                      transformOrigin: "55% 39%",
                    }
              }
            >
              <VisualAsset asset={asset} productionId={production.id} />
            </AbsoluteFill>
          </AbsoluteFill>
        ) : (
          <svg viewBox="0 0 904 782" width="904" height="782" aria-hidden>
            <path
              d="M80 195H824M80 391H824M80 587H824M270 77V704M452 77V704M634 77V704"
              stroke="#003629"
              strokeOpacity=".16"
              strokeWidth="2"
              fill="none"
            />
            <circle cx="543" cy="297" r="82" fill={green} />
            <path
              d="M513 300L536 322L574 276"
              fill="none"
              stroke={paper}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </>
  );
}

function Payment({ frame }: { frame: number }) {
  const trace = ramp(frame, 16, 60);
  const first = ramp(frame, 18, 46);
  const second = ramp(frame, 45, 75);
  return (
    <>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 62% 52%, #275b49 0%, #073c2e 44%, #002e23 100%)",
        }}
      />
      <Texture opacity={0.29} />
      <svg
        viewBox="0 0 1080 1920"
        width="1080"
        height="1920"
        aria-hidden
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <linearGradient id="nemi-seal" x1="0" x2=".95" y1="0" y2=".85">
            <stop stopColor="#fffceb" />
            <stop offset=".48" stopColor="#e1e9d9" />
            <stop offset="1" stopColor="#8eafa0" />
          </linearGradient>
          <linearGradient id="nemi-seal-edge" x1="0" x2="1" y1="0" y2=".75">
            <stop stopColor="#b7c9b8" />
            <stop offset="1" stopColor="#527d6d" />
          </linearGradient>
          <radialGradient id="nemi-seal-shadow">
            <stop stopColor="#001e16" stopOpacity=".76" />
            <stop offset="1" stopColor="#001e16" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="766"
          cy="1179"
          rx="268"
          ry="144"
          fill="url(#nemi-seal-shadow)"
          opacity={second}
        />
        <ellipse
          cx="294"
          cy="1355"
          rx="222"
          ry="124"
          fill="url(#nemi-seal-shadow)"
          opacity={first}
        />
        <path
          d="M-123 1390L1203 828"
          stroke="#b5d5be"
          strokeOpacity=".18"
          strokeWidth="2"
        />
        <path
          d="M-123 1390L1203 828"
          pathLength="1"
          stroke="#d5e6ca"
          strokeOpacity=".86"
          strokeWidth="3"
          strokeDasharray={1}
          strokeDashoffset={1 - trace}
        />
        <g
          opacity={first}
          transform={`translate(${278 + (1 - first) * 31} ${1182 + (1 - first) * 54}) rotate(-18) scale(${0.8 + 0.2 * first})`}
        >
          <ellipse cy="22" rx="137" ry="101" fill="url(#nemi-seal-edge)" />
          <ellipse rx="137" ry="101" fill="url(#nemi-seal)" />
          <ellipse
            rx="109"
            ry="78"
            fill="none"
            stroke="#698d80"
            strokeOpacity=".45"
            strokeWidth="2"
          />
          <g
            fill="none"
            stroke={green}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle r="37" />
            <path d="M0 -21V0L17 8" />
          </g>
        </g>
        <g
          opacity={second}
          transform={`translate(${753 - (1 - second) * 32} ${978 + (1 - second) * 63}) rotate(-18) scale(${0.82 + 0.18 * second})`}
        >
          <ellipse cy="18" rx="170" ry="136" fill="url(#nemi-seal-edge)" />
          <ellipse rx="170" ry="137" fill="url(#nemi-seal)" />
          <ellipse
            rx="137"
            ry="107"
            fill="none"
            stroke="#698d80"
            strokeOpacity=".5"
            strokeWidth="2"
          />
          <g
            fill="none"
            stroke={green}
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="-53" y="-34" width="106" height="68" rx="11" />
            <path d="M-53 -12H53M-34 13H-16" />
          </g>
        </g>
      </svg>
    </>
  );
}

function Reminders({
  frame,
  asset,
  production,
  scene,
}: SceneProps & { frame: number }) {
  const trace = ramp(frame, 8, 65);
  return (
    <>
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 53% 40%, #fffdf5 6%, #eeefe6 58%, #dde6da 100%)",
        }}
      />
      {asset && (
        <AbsoluteFill
          style={{
            opacity: 0.37 * ramp(frame, 0, 28),
            maskImage:
              "radial-gradient(ellipse 65% 38% at 76% 33%, black 7%, transparent 100%)",
            transform: `scale(${1 + (frame / scene.durationFrames) * 0.05})`,
            transformOrigin: "70% 38%",
          }}
        >
          <VisualAsset asset={asset} productionId={production.id} />
        </AbsoluteFill>
      )}
      <Texture opacity={0.25} />
      <svg
        viewBox="0 0 1080 1920"
        width="1080"
        height="1920"
        aria-hidden
        style={{ position: "absolute", inset: 0 }}
      >
        <defs>
          <radialGradient id="nemi-pulse" cx=".37" cy=".31" r=".75">
            <stop stopColor="#477c66" />
            <stop offset="1" stopColor="#003629" />
          </radialGradient>
        </defs>
        <path
          d="M91 864C257 864 296 700 425 700S608 538 738 538H989"
          fill="none"
          stroke={green}
          strokeOpacity=".24"
          strokeWidth="2"
        />
        <path
          d="M91 864C257 864 296 700 425 700S608 538 738 538H989"
          pathLength="1"
          fill="none"
          stroke={green}
          strokeWidth="3"
          strokeDasharray={1}
          strokeDashoffset={1 - trace}
        />
        {[
          [172, 847],
          [426, 700],
          [738, 538],
        ].map(([x, y], index) => {
          const delay = 15 + index * 17;
          const arrival = ramp(frame, delay, delay + 17);
          const echo = ramp(frame, delay + 3, delay + 51);
          return (
            <g key={index} transform={`translate(${x} ${y})`} opacity={arrival}>
              <circle
                r={32 + 121 * echo}
                fill="none"
                stroke={green}
                strokeWidth="2"
                opacity={0.67 * (1 - echo)}
              />
              <circle
                r={53 + 14 * arrival}
                fill="none"
                stroke={green}
                strokeWidth="1.5"
                opacity=".34"
              />
              <circle
                cy="8"
                r={20 + 17 * arrival}
                fill="#779786"
                opacity=".6"
              />
              <circle r={20 + 17 * arrival} fill="url(#nemi-pulse)" />
            </g>
          );
        })}
      </svg>
    </>
  );
}

function Signature({ frame, ...props }: SceneProps & { frame: number }) {
  const { brand, production, scene } = props;
  const { safe } = useStage(production);
  const logo = brand.logos.find(({ file }) => file === "nemi-wordmark.svg");
  const wipe = ramp(frame, 4, 28);
  const link = ramp(frame, 27, 49);
  return (
    <>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at 47% 38%, #fffef8 12%, ${paper} 63%, #edf0e6 100%)`,
        }}
      />
      <Texture />
      <div
        data-vf-safe-area
        style={{
          position: "absolute",
          ...safe,
          textAlign: "center",
          color: green,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 484,
            left: 0,
            right: 0,
            height: 224,
            clipPath: `inset(0 ${(1 - wipe) * 100}% 0 0)`,
            transform: `translateX(${(1 - wipe) * -25}px)`,
          }}
        >
          <Img
            src={brandAssetUrl(brand.id, logo?.file ?? "nemi-wordmark.svg")}
            alt={logo?.alt ?? "Nemi"}
            style={{ width: 555, height: "100%", objectFit: "contain" }}
          />
        </div>
        <div
          aria-hidden
          style={{
            position: "absolute",
            top: 778,
            left: "calc(50% - 48px)",
            width: 96,
            height: 2,
            background: green,
            opacity: 0.63,
            transform: `scaleX(${ramp(frame, 15, 43)})`,
          }}
        />
        <TypeBlock
          {...props}
          frame={frame}
          style={{ top: 840 }}
          size={106}
          delay={17}
          copy={false}
          center
        />
        {scene.copy && (
          <div
            data-vf-text
            data-vf-safe
            data-vf-fit
            style={{
              position: "absolute",
              top: 974,
              left: 0,
              right: 0,
              color: ink,
              fontFamily: brandFont(brand, "mono"),
              fontSize: 44,
              fontWeight: 500,
              letterSpacing: "-.036em",
              opacity: link,
              transform: `translateY(${(1 - link) * 13}px)`,
            }}
          >
            {scene.copy}
          </div>
        )}
      </div>
    </>
  );
}

export const nemiSceneIds = new Set([
  "ausencia",
  "mirada",
  "agenda",
  "abono",
  "recordatorio",
  "cierre",
]);

export function NemiScene(props: SceneProps) {
  const frame = useCurrentFrame();
  const { scene, production } = props;
  const { safe } = useStage(production);
  let art: ReactNode;
  let type: ReactNode;
  const titles = { ...props, frame };
  switch (scene.id) {
    case "ausencia":
      art = <Clinic {...props} frame={frame} portrait={false} />;
      type = (
        <>
          <Rule frame={frame} color={paper} style={{ top: 39, left: 0 }} />
          <TypeBlock {...titles} style={{ top: 87, color: paper }} size={141} />
        </>
      );
      break;
    case "mirada":
      art = <Clinic {...props} frame={frame} portrait />;
      type = (
        <>
          <Rule frame={frame} color={paper} style={{ top: 857, left: 0 }} />
          <TypeBlock
            {...titles}
            style={{ top: 904, color: paper }}
            size={123}
            delay={8}
          />
        </>
      );
      break;
    case "agenda":
      art = <Agenda {...props} frame={frame} duration={scene.durationFrames} />;
      type = (
        <>
          <TypeBlock
            {...titles}
            style={{ top: 68, color: green }}
            size={133}
            copy={false}
          />
          <SupportingCopy {...titles} top={1285} color={green} />
        </>
      );
      break;
    case "abono":
      art = <Payment frame={frame} />;
      type = (
        <>
          <Rule frame={frame} color={paper} style={{ top: 39, left: 0 }} />
          <TypeBlock
            {...titles}
            style={{ top: 87, color: paper }}
            size={148}
            copy={false}
          />
          <SupportingCopy {...titles} top={1271} color={paper} />
        </>
      );
      break;
    case "recordatorio":
      art = <Reminders {...props} frame={frame} />;
      type = (
        <>
          <Rule frame={frame} color={green} style={{ top: 887, left: 0 }} />
          <TypeBlock
            {...titles}
            style={{ top: 934, color: green }}
            size={118}
            delay={13}
          />
        </>
      );
      break;
    case "cierre":
      art = <Signature {...props} frame={frame} />;
      break;
  }
  return (
    <AbsoluteFill
      data-vf-scene={scene.id}
      style={{ overflow: "hidden", background: green }}
    >
      {art}
      {type && (
        <div data-vf-safe-area style={{ position: "absolute", ...safe }}>
          {type}
        </div>
      )}
    </AbsoluteFill>
  );
}

function SupportingCopy({
  frame,
  scene,
  brand,
  top,
  color,
}: SceneProps & { frame: number; top: number; color: string }) {
  const t = ramp(frame, 33, 57);
  if (!scene.copy) return null;
  return (
    <div
      data-vf-text
      data-vf-safe
      data-vf-fit
      style={{
        position: "absolute",
        top,
        left: 0,
        maxWidth: 790,
        color,
        fontFamily: brandFont(brand, "mono"),
        fontSize: 38,
        fontWeight: 500,
        letterSpacing: "-.033em",
        lineHeight: 1.2,
        opacity: t,
        transform: `translateY(${(1 - t) * 16}px)`,
      }}
    >
      {scene.copy}
    </div>
  );
}

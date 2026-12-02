/* Dev Recall — Computer Networks interview cheat sheet.
   Sources consulted: IETF RFCs (791, 8200, 1918, 6598, 1071, 2131, 9293, 6298, 5681, 9438, 1034/1035,
   9110–9114, 9000, 8446, 6455), MDN Web Docs (HTTP, TLS, WebSockets), Python ipaddress docs,
   Cloudflare Learning Center, and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must print
   exactly that output. */
DR.register({
  id: "computer-networks",
  module: "cs",
  title: "Computer Networks",
  sub: "OSI/TCP-IP, IP & subnetting, TCP vs UDP, DNS, HTTP/HTTPS & TLS, what happens on a URL",
  lang: "text",
  intro: "Networking rounds check that you can explain **how bytes actually travel**: the layer model, addressing and subnetting, how TCP makes an unreliable network reliable, how DNS and HTTP/TLS work, and what sits in between (NAT, proxies, load balancers, CDNs, firewalls). The favourite closing question is “what happens when you type a URL”, which ties it all together. Read the 15-minute revision first, run the Python demos to make the maths concrete, then switch to **Quiz** mode and answer out loud.",
  quick: [
    "**OSI** has 7 layers (Physical, Data link, Network, Transport, Session, Presentation, Application). **TCP/IP** has 4 (Link, Internet, Transport, Application). PDUs: bits → frame → packet → segment/datagram → data.",
    "**Hub** = L1 repeater (one collision domain). **Switch** = L2, forwards by MAC table. **Router** = L3, forwards by IP and splits broadcast domains. **Gateway** = translates between different networks or protocols.",
    "**MAC** is a 48-bit hardware address used inside one link. **IP** is a logical, routable address. **ARP** maps IP → MAC on the local network; the MAC changes at every hop, the IP stays the same (except through NAT).",
    "IPv4 = 32 bits (~4.3 billion addresses), IPv6 = 128 bits. IPv6 has no broadcast, no NAT need, a fixed 40-byte header, and uses NDP instead of ARP.",
    "**CIDR** `/n` = n network bits. Hosts = 2^(32−n) − 2. Private ranges: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`. Loopback `127.0.0.0/8`, link-local `169.254.0.0/16`.",
    "**NAT/PAT** rewrites private IP:port to one public IP with unique ports. **DHCP** hands out IPs with **DORA**: Discover, Offer, Request, Ack (UDP 67/68).",
    "**ICMP** carries errors and diagnostics: `ping` = Echo Request/Reply; `traceroute` raises the TTL by 1 each probe and reads the ICMP Time Exceeded replies.",
    "Routing: **distance vector** (RIP, Bellman-Ford, hop count ≤ 15) vs **link state** (OSPF, Dijkstra, full map). **BGP** is path-vector routing between autonomous systems over TCP 179.",
    "**TCP** = connection-oriented, reliable, ordered, flow + congestion control, 20-byte header. **UDP** = connectionless, best-effort, 8-byte header, used by DNS, video, games and QUIC.",
    "Handshake: SYN → SYN-ACK → ACK. Teardown: FIN → ACK, FIN → ACK. The side that closes first waits in **TIME_WAIT** for 2×MSL (60 s on Linux).",
    "**Flow control** protects the receiver (advertised window `rwnd`). **Congestion control** protects the network (`cwnd`: slow start, AIMD, fast retransmit on 3 duplicate ACKs; CUBIC is the Linux default, BBR models bandwidth and RTT).",
    "**DNS**: browser/OS cache → recursive resolver → root → TLD → authoritative. Records: A, AAAA, CNAME, MX, NS, TXT, SOA, PTR, SRV. **TTL** controls caching.",
    "**HTTP/1.1** = text, one request at a time per connection. **HTTP/2** = binary frames multiplexed on one TCP connection, HPACK. **HTTP/3** = HTTP over **QUIC** (UDP), no TCP head-of-line blocking, 0/1-RTT setup.",
    "**TLS 1.3**: 1-RTT handshake, ECDHE key exchange only (forward secrecy), AEAD ciphers only. Asymmetric crypto authenticates and agrees a key; fast **symmetric** crypto encrypts the data.",
    "Forward proxy acts for **clients**; reverse proxy acts for **servers** (TLS termination, caching, load balancing). L4 LBs route by IP:port, L7 LBs by HTTP content. CDNs cache at the edge near users.",
    "Attacks: **DDoS** (volumetric, SYN flood, L7 floods), **MITM** (ARP spoofing, rogue Wi-Fi; stopped by TLS + HSTS), **DNS spoofing/cache poisoning** (stopped by DNSSEC, random ports and IDs, DoH/DoT)."
  ],
  groups: [
    {
      g: "Foundations & models",
      items: [
        {
          id: "network-types", t: "Network types & topologies", level: "basic",
          tldr: "Networks are classified by size (PAN, LAN, MAN, WAN) and by how nodes are wired together (topology).",
          points: [
            "**LAN** covers a home, office or building. It is owned by one organisation, fast and low latency (Ethernet, Wi-Fi).",
            "**MAN** spans a city or campus (for example a city fibre ring). **WAN** spans countries; the Internet is the biggest WAN. WANs usually run over leased lines, MPLS or the public Internet with VPNs.",
            "**PAN** is a few metres (Bluetooth). **WLAN** is a wireless LAN. **SAN** is a storage network.",
            "**Physical topology** is how cables run; **logical topology** is how data flows. Modern Ethernet is a physical **star** around a switch.",
            "Key trade-off: more redundant links (mesh) means better fault tolerance but more cost and complexity."
          ],
          table: {
            title: "Topologies",
            head: ["Topology", "Shape", "Strength", "Weakness"],
            rows: [
              ["Bus", "All nodes on one shared cable", "Cheap, simple", "One cable break or collision storm takes it down"],
              ["Star", "Every node to a central switch", "Easy to add nodes, fault isolated", "The central device is a single point of failure"],
              ["Ring", "Each node linked to two neighbours", "Predictable access (token)", "One break can stop the ring unless it is dual"],
              ["Mesh", "Many or all nodes interconnected", "Highly redundant (WAN core, data centres)", "Full mesh needs n(n−1)/2 links"],
              ["Tree / hybrid", "Stars joined hierarchically", "Scales (access → distribution → core)", "Upper-level failures cut off whole branches"]
            ]
          },
          tips: [
            "Do not confuse the Internet (a network of networks, a WAN) with the Web (an application, HTTP, that runs on it).",
            "Data centres use a **leaf-spine** design, a kind of partial mesh where every leaf switch connects to every spine switch."
          ],
          qa: [
            ["Difference between LAN, MAN and WAN?", "They differ by **geographic scope** and ownership. A **LAN** covers one site, is privately owned and very fast. A **MAN** covers a city or campus. A **WAN** connects sites across countries, usually over carrier links or the Internet, with higher latency and cost.\nThe Internet itself is the largest WAN."],
            ["How many links does a full mesh of n nodes need?", "**n(n−1)/2**. For 10 nodes that is 45 links. That is why full mesh is used only in small, critical cores, and larger networks use partial mesh or leaf-spine."],
            ["Which topology does a typical office network use?", "Physically a **star** (or tree of stars): each PC connects to an access switch, access switches connect to distribution and core switches. It is easy to troubleshoot because a broken cable affects only one device."]
          ]
        },
        {
          id: "osi-tcpip", t: "OSI vs TCP/IP models & encapsulation", level: "basic",
          tldr: "OSI is a 7-layer teaching model; TCP/IP is the 4-layer model the Internet really uses. Each layer wraps the data from the layer above in its own header.",
          points: [
            "Each layer offers a service to the layer above and uses the one below. Peers at the same layer on two hosts “talk” through their headers.",
            "**Encapsulation**: data → TCP adds a header (segment) → IP adds a header (packet) → Ethernet adds header + trailer (frame) → bits on the wire. The receiver **decapsulates** in reverse.",
            "**PDU names**: Application = data/message, Transport = segment (TCP) or datagram (UDP), Network = packet, Data link = frame, Physical = bits.",
            "TCP/IP merges OSI layers 5–7 into **Application** and layers 1–2 into **Link** (network access). Some books show a 5-layer hybrid that keeps Physical separate.",
            "Mnemonic (top-down): **All People Seem To Need Data Processing**.",
            "TLS does not fit neatly: it sits between TCP and HTTP, so people place it at layer 5/6 or call it part of the application layer."
          ],
          table: {
            title: "Layers, protocols and devices",
            head: ["OSI layer", "TCP/IP layer", "PDU", "Protocols / examples", "Devices"],
            rows: [
              ["7 Application", "Application", "Data", "HTTP, DNS, SMTP, FTP, SSH, DHCP", "L7 load balancer, WAF, proxy"],
              ["6 Presentation", "Application", "Data", "Encoding, compression, TLS (encryption)", "—"],
              ["5 Session", "Application", "Data", "Session setup/teardown, RPC, sockets API", "—"],
              ["4 Transport", "Transport", "Segment / datagram", "TCP, UDP, QUIC (over UDP)", "L4 load balancer, stateful firewall"],
              ["3 Network", "Internet", "Packet", "IPv4, IPv6, ICMP, OSPF, BGP (runs over TCP)", "Router, L3 switch"],
              ["2 Data link", "Link", "Frame", "Ethernet, Wi-Fi (802.11), ARP, VLAN (802.1Q)", "Switch, bridge, access point"],
              ["1 Physical", "Link", "Bits", "Cables, fibre, radio, voltages", "Hub, repeater, NIC, modem"]
            ]
          },
          code: {
            title: "Encapsulation overhead (py)", lang: "py",
            src: `# Encapsulation: each layer wraps the payload from the layer above
layers = [
    ("Application", "HTTP", "data", 0),
    ("Transport", "TCP", "segment", 20),
    ("Network", "IPv4", "packet", 20),
    ("Data link", "Ethernet", "frame", 18),   # 14-byte header + 4-byte FCS trailer
]
size = len(b"GET / HTTP/1.1\\r\\nHost: example.com\\r\\n\\r\\n")
for name, proto, pdu, overhead in layers:
    size += overhead
    print(f"{name:<12} {proto:<9} {pdu:<8} {size:>3} bytes")

mtu = 1500
print("max TCP payload (MSS) on Ethernet:", mtu - 20 - 20)`,
            out: `Application  HTTP      data      37 bytes
Transport    TCP       segment   57 bytes
Network      IPv4      packet    77 bytes
Data link    Ethernet  frame     95 bytes
max TCP payload (MSS) on Ethernet: 1460`
          },
          tips: [
            "ARP is often asked “which layer?”. It resolves L3 to L2 addresses and is carried directly in Ethernet frames, so call it **layer 2 (2.5)** and explain why.",
            "BGP is a routing (L3) concern but it runs over TCP port 179, so it is technically an application-layer protocol. Interviewers like that nuance."
          ],
          qa: [
            ["Difference between the OSI and TCP/IP models?", "OSI is a **theoretical 7-layer model** designed before the protocols. **TCP/IP** is a **practical 4-layer model** built around real protocols: Link, Internet, Transport, Application.\nTCP/IP folds Session and Presentation into Application, and Physical plus Data link into Link. The Internet runs on TCP/IP; OSI is mostly used to talk about problems."],
            ["What is encapsulation?", "Each layer adds its own **header** (and sometimes trailer) around the data from the layer above. HTTP data gets a TCP header to become a segment, an IP header to become a packet, and an Ethernet header and FCS to become a frame.\nRouters strip and rebuild only the L2 frame at each hop; the IP packet inside travels end to end."],
            ["What is MTU and MSS?", "**MTU** is the largest L3 packet a link can carry (1500 bytes on Ethernet). **MSS** is the largest TCP payload: MTU minus the IP and TCP headers, so 1460 for IPv4 without options.\nIf a packet is too big for a link, IPv4 routers may fragment it unless DF is set; IPv6 routers never fragment and send ICMPv6 “Packet Too Big” instead (Path MTU Discovery)."]
          ],
          hood: {
            impl: "On send, each layer prepends its header; on receive, each layer reads and removes its own header and hands the rest up, using a type/protocol/port field to pick the next handler.",
            diagram: `                        ┌──────────────────────┐
Application             │      HTTP data       │
                        └──────────────────────┘
               ┌────────┬──────────────────────┐
Transport      │TCP hdr │      HTTP data       │  segment
               └────────┴──────────────────────┘
       ┌───────┬────────┬──────────────────────┐
Network│IP hdr │TCP hdr │      HTTP data       │  packet
       └───────┴────────┴──────────────────────┘
┌──────┬───────┬────────┬──────────────────────┬─────┐
│Eth   │IP hdr │TCP hdr │      HTTP data       │ FCS │  frame
└──────┴───────┴────────┴──────────────────────┴─────┘
Demux keys: EtherType 0x0800 → IPv4, IP protocol 6 → TCP,
            TCP dst port 443 → the process with that socket`,
            points: [
              "The **EtherType**, IP **protocol number** and **port** fields are how each layer knows who to pass the payload to.",
              "At each router hop the L2 header is replaced (new source/destination MAC) and the IP TTL is decremented, so the IP header checksum is recomputed.",
              "Tunnels (VPN, VXLAN, GRE) are just encapsulation again: a whole packet becomes the payload of another packet."
            ]
          }
        },
        {
          id: "devices", t: "Hub vs switch vs router vs gateway", level: "basic",
          tldr: "A hub repeats bits, a switch forwards frames by MAC, a router forwards packets by IP, and a gateway connects different networks or protocols.",
          points: [
            "**Hub** (L1): repeats every signal out of every port. Half duplex, one big **collision domain**. Obsolete.",
            "**Switch** (L2): learns which MAC is on which port (MAC / CAM table), forwards frames only to that port, **floods** unknown and broadcast frames. Each port is its own collision domain; all ports share one **broadcast domain** per VLAN.",
            "**Router** (L3): looks up the destination IP in its routing table (longest prefix match), decrements TTL and forwards. Each interface is a separate broadcast domain.",
            "**Gateway**: any node that connects two different networks. The **default gateway** is the router a host sends to for non-local destinations. Protocol gateways translate (e.g. VoIP to PSTN).",
            "**L3 switch** = switch hardware that also routes between VLANs at wire speed. **Bridge** = an early 2-port switch. **Access point** = bridges Wi-Fi to Ethernet.",
            "**VLANs** split one physical switch into separate L2 networks; trunk ports carry several VLANs with 802.1Q tags."
          ],
          table: {
            head: ["Device", "Layer", "Forwards by", "Collision domains", "Broadcast domains"],
            rows: [
              ["Hub", "1", "Nothing; repeats to all ports", "1 for all ports", "1"],
              ["Switch", "2", "MAC address table", "1 per port", "1 (per VLAN)"],
              ["Router", "3", "Routing table, IP prefix", "1 per port", "1 per interface"],
              ["L7 gateway / proxy", "7", "Application data (URL, headers)", "n/a", "n/a"]
            ]
          },
          tips: [
            "Switches learn MACs from the **source** address of incoming frames and forward using the **destination** address.",
            "Switching loops cause broadcast storms because Ethernet frames have no TTL. **STP** (Spanning Tree Protocol) blocks redundant links to prevent this."
          ],
          qa: [
            ["Difference between a hub, a switch and a router?", "A **hub** is a layer-1 repeater: every frame goes to every port, so all devices share one collision domain. A **switch** is layer 2: it learns MAC addresses and sends each frame only to the right port. A **router** is layer 3: it connects different IP networks and chooses the next hop with its routing table.\nSwitches build a LAN; routers connect LANs to each other and to the Internet."],
            ["What is a default gateway?", "The **router address a host sends packets to when the destination is not on its own subnet**. The host checks “is the destination in my network (IP AND mask)?”. If not, it ARPs for the gateway's MAC and sends the frame there, while the IP destination stays the remote host."],
            ["Collision domain vs broadcast domain?", "A **collision domain** is the set of devices whose transmissions can collide (shared medium); switches give each port its own. A **broadcast domain** is the set of devices that receive an L2 broadcast like an ARP request; only routers (or VLANs) split it."]
          ]
        }
      ]
    },
    {
      g: "Addressing & the network layer",
      items: [
        {
          id: "mac-arp", t: "MAC vs IP addresses & ARP", level: "basic",
          tldr: "MAC addresses deliver frames on one link; IP addresses deliver packets end to end; ARP finds the MAC for an IP on the local network.",
          points: [
            "**MAC**: 48 bits written as 6 hex bytes (`3c:22:fb:12:34:56`). The first 3 bytes are the vendor **OUI**. It is burned into the NIC but can be changed (phones randomise it per Wi-Fi network for privacy).",
            "**IP**: logical, hierarchical (network + host part) and assigned by configuration or DHCP, so it can be routed and summarised.",
            "**ARP**: the host broadcasts “who has 192.168.1.1?” to `ff:ff:ff:ff:ff:ff`; the owner replies by unicast with its MAC. The answer is cached in the **ARP table** for a short time.",
            "For a remote destination the host ARPs for the **default gateway**, not for the remote host.",
            "**Gratuitous ARP**: a host announces its own IP→MAC mapping (used after failover and to detect duplicate IPs). IPv6 replaces ARP with **NDP** (Neighbor Solicitation/Advertisement over ICMPv6 multicast).",
            "ARP has **no authentication**, which makes ARP spoofing possible."
          ],
          table: {
            head: ["", "MAC address", "IP address"],
            rows: [
              ["Layer", "2 (data link)", "3 (network)"],
              ["Size", "48 bits", "32 bits (v4) / 128 bits (v6)"],
              ["Assigned by", "Manufacturer (can be overridden)", "Admin or DHCP / SLAAC"],
              ["Scope", "One link; rewritten at every router hop", "End to end (unless NAT)"],
              ["Structure", "Flat (OUI + serial)", "Hierarchical (prefix + host), routable"]
            ]
          },
          code: {
            title: "Next hop and ARP decision (py)", lang: "py",
            src: `import ipaddress

# Simplified ARP decision: same subnet -> ARP for the target, else ARP for the gateway
my_if = ipaddress.ip_interface("192.168.1.10/24")
gateway = ipaddress.ip_address("192.168.1.1")
arp_cache = {"192.168.1.1": "aa:bb:cc:00:00:01"}

def next_hop(dst):
    dst = ipaddress.ip_address(dst)
    return dst if dst in my_if.network else gateway

for dst in ["192.168.1.20", "142.250.1.1"]:
    hop = str(next_hop(dst))
    mac = arp_cache.get(hop)
    action = f"cache hit -> {mac}" if mac else "broadcast ARP 'who has " + hop + "?' to ff:ff:ff:ff:ff:ff"
    print(f"dst {dst:<13} next hop {hop:<12} {action}")

# A MAC address: first 3 bytes = OUI (vendor), bit 0 of byte 0 = multicast flag
mac = "3c:22:fb:12:34:56"
b0 = int(mac.split(":")[0], 16)
print("OUI", mac[:8], "multicast", bool(b0 & 1), "locally administered", bool(b0 & 2))`,
            out: `dst 192.168.1.20  next hop 192.168.1.20 broadcast ARP 'who has 192.168.1.20?' to ff:ff:ff:ff:ff:ff
dst 142.250.1.1   next hop 192.168.1.1  cache hit -> aa:bb:cc:00:00:01
OUI 3c:22:fb multicast False locally administered False`
          },
          tips: [
            "Remember: across a path, the **IP addresses stay the same and the MAC addresses change at every hop**.",
            "Use `arp -a` (or `ip neigh` on Linux) to see the ARP cache."
          ],
          qa: [
            ["Why do we need both MAC and IP addresses?", "They solve different problems. **MAC** addresses are flat and only meaningful on one link, which is fine for delivering a frame to the next device. **IP** addresses are hierarchical, so routers can summarise them and find paths across the world.\nThe IP says where the packet is finally going; the MAC says which device on this wire gets it next."],
            ["How does ARP work?", "When a host needs the MAC for an IP on its subnet and it is not in the cache, it **broadcasts an ARP request** (“who has 10.0.0.5? tell 10.0.0.2”). Every host sees it, only the owner replies with a **unicast ARP reply** containing its MAC, and the sender caches the mapping."],
            ["What is ARP spoofing and how do you defend against it?", "An attacker sends **forged ARP replies** that map the gateway's IP to the attacker's MAC, so victims send their traffic through the attacker (a MITM). Defences: **Dynamic ARP Inspection** with DHCP snooping on switches, static ARP entries for critical hosts, network segmentation and, above all, end-to-end encryption (TLS) so intercepted traffic is useless."]
          ]
        },
        {
          id: "ipv4-ipv6", t: "IPv4 vs IPv6", level: "basic",
          tldr: "IPv6 replaces 32-bit addresses with 128-bit ones and simplifies the header; both run side by side today (dual stack).",
          points: [
            "IPv4 has about 4.3 billion addresses and has run out at the registries; **NAT** and CGNAT stretch it.",
            "IPv6 addresses are 8 groups of 16-bit hex. Drop leading zeros and replace one run of zero groups with `::` (`2001:db8::ff00:42:8329`).",
            "IPv6 has no broadcast (it uses **multicast** and **anycast**), and hosts can configure themselves with **SLAAC** from router advertisements, or use DHCPv6.",
            "IPv6 header is a fixed **40 bytes** with no checksum and no router fragmentation; options moved to **extension headers**. IPv4's header is 20–60 bytes.",
            "Common IPv6 prefixes: `::1` loopback, `fe80::/10` link-local, `fc00::/7` unique local (private-like), `2000::/3` global unicast. A LAN subnet is normally a **/64**.",
            "Transition: **dual stack** (both), **tunnelling** (6in4) and **translation** (NAT64/DNS64). Browsers use **Happy Eyeballs** to race IPv6 and IPv4 connections."
          ],
          table: {
            head: ["Feature", "IPv4", "IPv6"],
            rows: [
              ["Address size", "32 bits, dotted decimal", "128 bits, colon hex"],
              ["Header", "20–60 bytes, has checksum", "Fixed 40 bytes, no checksum"],
              ["Fragmentation", "Senders and routers", "Senders only (PMTUD)"],
              ["Address config", "Manual or DHCP", "SLAAC, DHCPv6 or manual"],
              ["L2 resolution", "ARP (broadcast)", "NDP (ICMPv6 multicast)"],
              ["Broadcast", "Yes", "No; multicast and anycast"],
              ["NAT", "Common", "Not needed (firewalls still used)"],
              ["Hop limit field", "TTL", "Hop Limit"]
            ]
          },
          code: {
            title: "IPv6 notation (py)", lang: "py",
            src: `import ipaddress

v6 = ipaddress.ip_address("2001:0db8:0000:0000:0000:ff00:0042:8329")
print(v6.compressed)
print(v6.exploded)
print(ipaddress.ip_address("::1").is_loopback,
      ipaddress.ip_address("fe80::1").is_link_local,
      ipaddress.ip_address("fd12:3456::1").is_private)

net = ipaddress.ip_network("2001:db8:abcd::/48")
print("subnets /64 in a /48:", 2 ** (64 - net.prefixlen))
print("hosts in one /64:", ipaddress.ip_network("2001:db8::/64").num_addresses)

# IPv4-mapped IPv6 address (dual-stack sockets)
m = ipaddress.ip_address("::ffff:192.0.2.1")
print(m.ipv4_mapped)`,
            out: `2001:db8::ff00:42:8329
2001:0db8:0000:0000:0000:ff00:0042:8329
True True True
subnets /64 in a /48: 65536
hosts in one /64: 18446744073709551616
192.0.2.1`
          },
          tips: [
            "`::` can appear **only once** in an address, otherwise it would be ambiguous.",
            "IPv6 without NAT does not mean “no firewall”. Home routers still block unsolicited inbound traffic by default."
          ],
          qa: [
            ["Main differences between IPv4 and IPv6?", "**Address size** (32 vs 128 bits), a **simpler fixed 40-byte header** without a checksum, **no broadcast**, **no fragmentation by routers**, built-in autoconfiguration (**SLAAC**) and **NDP** instead of ARP. IPsec support was designed in, and the huge address space removes the need for NAT."],
            ["Why was the IPv6 header checksum removed?", "Link layers (Ethernet FCS) and transport layers (TCP/UDP checksums, which are mandatory in IPv6) already detect errors. Removing it means routers do not recompute a checksum at every hop when the hop limit changes, which makes forwarding faster."],
            ["How does a host get an IPv6 address without DHCP?", "With **SLAAC**: the router multicasts a Router Advertisement with the /64 prefix, the host builds the last 64 bits itself (random/privacy or stable identifiers), checks uniqueness with Duplicate Address Detection, and starts using it."]
          ]
        },
        {
          id: "subnetting", t: "IP classes, CIDR, subnetting & private ranges", level: "mid",
          tldr: "CIDR writes a network as address/prefix; subnetting borrows host bits to make smaller networks, and the mask tells a host what is local.",
          points: [
            "**Classful** (historic): A `0–127` /8, B `128–191` /16, C `192–223` /24, D `224–239` multicast, E `240–255` reserved. Replaced by **CIDR** in 1993 because fixed sizes wasted addresses.",
            "**/n** means the first n bits are the network. Addresses = 2^(32−n); usable hosts = 2^(32−n) − 2 (network and broadcast addresses are reserved). /31 is allowed for point-to-point links and /32 is a single host.",
            "Network address = IP AND mask. Broadcast = network OR wildcard (inverted mask).",
            "**Subnetting**: borrowing b host bits gives 2^b subnets. **Supernetting / summarisation** merges contiguous networks into one route (four /24s → one /22). **VLSM** uses different prefix lengths in one design.",
            "**Private (RFC 1918)**: `10.0.0.0/8`, `172.16.0.0/12` (172.16–172.31), `192.168.0.0/16`. Not routed on the Internet, so they need NAT.",
            "Other special ranges: `127.0.0.0/8` loopback, `169.254.0.0/16` link-local (APIPA, when DHCP fails), `100.64.0.0/10` carrier-grade NAT shared space, `0.0.0.0/0` default route."
          ],
          table: {
            title: "Prefix cheat sheet",
            head: ["Prefix", "Mask", "Addresses", "Usable hosts"],
            rows: [
              ["/8", "255.0.0.0", "16,777,216", "16,777,214"],
              ["/16", "255.255.0.0", "65,536", "65,534"],
              ["/24", "255.255.255.0", "256", "254"],
              ["/26", "255.255.255.192", "64", "62"],
              ["/28", "255.255.255.240", "16", "14"],
              ["/30", "255.255.255.252", "4", "2"],
              ["/32", "255.255.255.255", "1", "1 (host route)"]
            ]
          },
          code: [
            {
              title: "Subnetting with ipaddress (py)", lang: "py",
              src: `import ipaddress

net = ipaddress.ip_network("192.168.10.0/26")
print(net, "mask", net.netmask, "wildcard", net.hostmask)
print("network", net.network_address, "broadcast", net.broadcast_address)
print("total", net.num_addresses, "usable", net.num_addresses - 2)
hosts = list(net.hosts())
print("first", hosts[0], "last", hosts[-1])

# Split a /24 into 4 equal subnets (borrow 2 bits)
for sub in ipaddress.ip_network("10.0.0.0/24").subnets(new_prefix=26):
    print(" ", sub)

ip = ipaddress.ip_address("10.0.0.77")
print(ip in ipaddress.ip_network("10.0.0.64/26"))

# Route summarisation (supernetting)
nets = [ipaddress.ip_network(n) for n in ("172.16.0.0/24", "172.16.1.0/24",
                                           "172.16.2.0/24", "172.16.3.0/24")]
print(list(ipaddress.collapse_addresses(nets)))`,
              out: `192.168.10.0/26 mask 255.255.255.192 wildcard 0.0.0.63
network 192.168.10.0 broadcast 192.168.10.63
total 64 usable 62
first 192.168.10.1 last 192.168.10.62
  10.0.0.0/26
  10.0.0.64/26
  10.0.0.128/26
  10.0.0.192/26
True
[IPv4Network('172.16.0.0/22')]`
            },
            {
              title: "Private and special ranges (py 3.9)", lang: "py",
              src: `import ipaddress

for a in ["10.1.2.3", "172.20.0.5", "172.32.0.5", "192.168.1.1",
          "100.64.0.1", "127.0.0.1", "169.254.10.20", "8.8.8.8"]:
    ip = ipaddress.ip_address(a)
    print(f"{a:<14} private={ip.is_private!s:<5} global={ip.is_global!s:<5} "
          f"loopback={ip.is_loopback!s:<5} link_local={ip.is_link_local}")

# Classful view (historic) from the first octet
def ip_class(a):
    o = int(a.split(".")[0])
    if o < 128: return "A /8"
    if o < 192: return "B /16"
    if o < 224: return "C /24"
    if o < 240: return "D multicast"
    return "E reserved"

print([ip_class(a) for a in ("10.0.0.1", "150.1.1.1", "200.1.1.1", "224.0.0.5")])`,
              out: `10.1.2.3       private=True  global=False loopback=False link_local=False
172.20.0.5     private=True  global=False loopback=False link_local=False
172.32.0.5     private=False global=True  loopback=False link_local=False
192.168.1.1    private=True  global=False loopback=False link_local=False
100.64.0.1     private=False global=False loopback=False link_local=False
127.0.0.1      private=True  global=False loopback=True  link_local=False
169.254.10.20  private=True  global=False loopback=False link_local=True
8.8.8.8        private=False global=True  loopback=False link_local=False
['A /8', 'B /16', 'C /24', 'D multicast']`
            }
          ],
          tips: [
            "Fast trick: the **block size** is 256 minus the interesting mask octet. For /26 (mask .192) blocks are 64 wide: .0, .64, .128, .192.",
            "`172.32.x.x` is **public**; the private block stops at 172.31.255.255.",
            "Cloud VPCs reserve extra addresses: AWS keeps the first 4 and the last 1 of every subnet."
          ],
          qa: [
            ["How many usable hosts are in a /27, and what is its mask?", "/27 leaves 5 host bits: 2^5 = **32 addresses, 30 usable**. The mask is **255.255.255.224**, so subnets start at multiples of 32 (.0, .32, .64 …)."],
            ["Split 192.168.1.0/24 into 4 equal subnets.", "Borrow 2 bits → **/26**, 64 addresses each: `192.168.1.0/26`, `.64/26`, `.128/26`, `.192/26`. Each has 62 usable hosts; for example the first one is .1–.62 with broadcast .63."],
            ["What is CIDR and why was it introduced?", "**Classless Inter-Domain Routing** lets a prefix be any length (`/n`) instead of fixed class A/B/C sizes. It stopped the waste (a company needing 500 hosts no longer took a class B of 65k) and allowed **route aggregation**, which keeps Internet routing tables smaller."],
            ["What is longest prefix match?", "When several routes cover a destination, the router picks the **most specific** (longest prefix). For 10.1.2.3 with routes 10.0.0.0/8 and 10.1.2.0/24, the /24 wins. The default route 0.0.0.0/0 matches everything and is used last."]
          ]
        },
        {
          id: "nat-dhcp", t: "NAT, PAT & DHCP (DORA)", level: "mid",
          tldr: "NAT lets many private hosts share public IPs by rewriting addresses; DHCP gives hosts their IP, mask, gateway and DNS automatically.",
          points: [
            "**Static NAT**: one private IP ↔ one public IP (to expose a server). **Dynamic NAT**: private IPs take public IPs from a pool.",
            "**PAT / NAT overload / NAPT**: many private hosts share **one public IP**; the router tells flows apart by rewriting the **source port** and keeping a translation table. This is what every home router does.",
            "Inbound traffic works only for flows that started inside, unless you configure **port forwarding**. This side effect acts like a basic firewall but is not a security feature.",
            "NAT breaks end-to-end addressing: peer-to-peer apps need **STUN/TURN/ICE** (WebRTC) to traverse it. **CGNAT** adds another NAT layer at the ISP.",
            "**DHCP DORA**: **D**iscover (client broadcast) → **O**ffer (server proposes an IP) → **R**equest (client broadcasts which offer it takes) → **A**ck (server confirms). UDP ports **67** (server) and **68** (client).",
            "Leases expire. The client renews at **T1 = 50%** of the lease directly with its server and at **T2 = 87.5%** with any server. A **DHCP relay** (`ip helper-address`) forwards broadcasts to a server on another subnet."
          ],
          code: [
            {
              title: "PAT translation table (py)", lang: "py",
              src: `import itertools

PUBLIC_IP = "203.0.113.5"
ports = itertools.count(40000)
nat = {}        # (inside ip, inside port) -> public port
reverse = {}    # public port -> (inside ip, inside port)

def outbound(src_ip, src_port, dst):
    key = (src_ip, src_port)
    if key not in nat:
        p = next(ports)
        nat[key], reverse[p] = p, key
    print(f"OUT {src_ip}:{src_port} -> {dst}  rewritten to {PUBLIC_IP}:{nat[key]}")

def inbound(dst_port):
    if dst_port in reverse:
        ip, port = reverse[dst_port]
        print(f"IN  {PUBLIC_IP}:{dst_port} -> forwarded to {ip}:{port}")
    else:
        print(f"IN  {PUBLIC_IP}:{dst_port} -> no mapping, dropped")

outbound("192.168.1.10", 51000, "93.184.216.34:443")
outbound("192.168.1.11", 51000, "93.184.216.34:443")   # same port, different host
inbound(40001)
inbound(41234)                                          # unsolicited`,
              out: `OUT 192.168.1.10:51000 -> 93.184.216.34:443  rewritten to 203.0.113.5:40000
OUT 192.168.1.11:51000 -> 93.184.216.34:443  rewritten to 203.0.113.5:40001
IN  203.0.113.5:40001 -> forwarded to 192.168.1.11:51000
IN  203.0.113.5:41234 -> no mapping, dropped`
            },
            {
              title: "DORA sequence (py)", lang: "py",
              src: `# DORA as a tiny simulation (DHCP uses UDP: client port 68, server port 67)
pool = ["192.168.1.100", "192.168.1.101"]
leases = {}

def dhcp(mac):
    print(f"{mac} DISCOVER  src 0.0.0.0:68 -> 255.255.255.255:67 (broadcast)")
    ip = leases.get(mac) or pool.pop(0)
    print(f"server   OFFER     {ip}, mask /24, router .1, DNS .1, lease 86400s")
    print(f"{mac} REQUEST   {ip} (broadcast, so other servers withdraw offers)")
    leases[mac] = ip
    print(f"server   ACK       {ip} is yours; renew (T1) at 50% of lease")

dhcp("aa:aa:aa:aa:aa:01")`,
              out: `aa:aa:aa:aa:aa:01 DISCOVER  src 0.0.0.0:68 -> 255.255.255.255:67 (broadcast)
server   OFFER     192.168.1.100, mask /24, router .1, DNS .1, lease 86400s
aa:aa:aa:aa:aa:01 REQUEST   192.168.1.100 (broadcast, so other servers withdraw offers)
server   ACK       192.168.1.100 is yours; renew (T1) at 50% of lease`
            }
          ],
          tips: [
            "If DHCP fails, Windows and macOS self-assign **169.254.x.x**. Seeing that address usually means “no DHCP server reachable”.",
            "**Rogue DHCP servers** can hand out a malicious gateway or DNS; switches prevent this with **DHCP snooping**."
          ],
          qa: [
            ["Difference between NAT and PAT?", "Basic **NAT** maps IP to IP, so it needs as many public addresses as concurrent inside hosts. **PAT** maps **IP:port to public IP:unique port**, so thousands of hosts share one public IP. Home routers use PAT."],
            ["Explain the DHCP process.", "**DORA**. The client has no IP, so it broadcasts a **Discover** from 0.0.0.0. Servers reply with an **Offer** (IP, mask, gateway, DNS, lease time). The client broadcasts a **Request** for one offer (this also tells other servers their offer was declined). The server confirms with an **Ack**, and the client may ARP-check the address before using it."],
            ["Why can't an outside client connect to a server behind NAT, and how do you fix it?", "The NAT has **no mapping** for an unsolicited inbound packet, so it drops it. Fixes: **port forwarding** / static NAT on the router, a reverse proxy or load balancer with a public IP, or for peer-to-peer, hole punching with **STUN**, falling back to a **TURN** relay."]
          ]
        },
        {
          id: "icmp", t: "ICMP, ping & traceroute", level: "basic",
          tldr: "ICMP is IP's error and diagnostics protocol; ping uses Echo messages and traceroute uses TTL expiry to map the path.",
          points: [
            "ICMP runs directly on IP (protocol number 1; ICMPv6 is 58). It has **no ports**. Messages have a type and a code.",
            "Common types: **0** Echo Reply, **3** Destination Unreachable (code 3 = port unreachable, code 4 = fragmentation needed), **8** Echo Request, **11** Time Exceeded.",
            "**ping** sends Echo Requests and measures round-trip time and loss. No reply does not prove the host is down; firewalls often block ICMP.",
            "**traceroute** sends probes with TTL = 1, 2, 3 … Each router that drops a probe with TTL 0 returns **Time Exceeded**, revealing itself. Linux/macOS send UDP probes to high ports by default; Windows `tracert` uses ICMP Echo.",
            "ICMP is required for **Path MTU Discovery**. Blocking all ICMP can cause “black hole” connections that hang on large packets.",
            "ICMP, IP, TCP and UDP headers all use the same 16-bit **one's-complement Internet checksum**."
          ],
          code: {
            title: "Internet checksum (RFC 1071) on an ICMP Echo (py)", lang: "py",
            src: `import struct

def internet_checksum(data: bytes) -> int:
    """RFC 1071: one's-complement sum of 16-bit words, then invert."""
    if len(data) % 2:
        data += b"\\x00"
    total = 0
    for (word,) in struct.iter_unpack("!H", data):
        total += word
        total = (total & 0xFFFF) + (total >> 16)   # fold the carry back in
    return ~total & 0xFFFF

# ICMP Echo Request: type=8, code=0, checksum=0 (placeholder), id, seq + payload
header = struct.pack("!BBHHH", 8, 0, 0, 0x1234, 1)
payload = b"ping"
csum = internet_checksum(header + payload)
print(hex(csum))

packet = struct.pack("!BBHHH", 8, 0, csum, 0x1234, 1) + payload
print("receiver check:", internet_checksum(packet))   # 0 means no error detected

corrupted = bytearray(packet)
corrupted[-1] ^= 0x01
print("after bit flip:", hex(internet_checksum(bytes(corrupted))))`,
            out: `0x6fa
receiver check: 0
after bit flip: 0x1`
          },
          tips: [
            "`* * *` in traceroute means that hop did not answer (rate limiting or filtering), not necessarily that the path is broken.",
            "The Internet checksum detects simple errors only; it is not cryptographic and cannot stop tampering."
          ],
          qa: [
            ["How does traceroute work?", "It sends packets with **increasing TTL** values starting at 1. Each router decrements TTL; the router where it hits 0 drops the packet and sends back an **ICMP Time Exceeded**, which reveals its address and the RTT. When the probe finally reaches the target, the target answers with Port Unreachable (UDP probes) or Echo Reply (ICMP probes), and traceroute stops."],
            ["Which layer does ping work at, and does it use a port?", "**Layer 3**. Ping uses ICMP Echo Request/Reply, which is carried directly in IP, so there is **no port** and no TCP or UDP involved."],
            ["A host does not answer ping but its website loads. Why?", "ICMP Echo is **blocked by a firewall** or security group, while TCP 443 is allowed. Ping tests only ICMP reachability; use `curl`, `nc -zv host 443` or a TCP traceroute to test the actual service."]
          ]
        },
        {
          id: "routing", t: "Routing: static vs dynamic, RIP, OSPF, BGP", level: "adv",
          tldr: "Routers pick next hops from a routing table filled by static entries or dynamic protocols: distance vector, link state inside a network, and BGP between networks.",
          points: [
            "**Static routes** are configured by hand: simple and predictable, but they do not adapt to failures. **Dynamic** protocols learn routes and converge after changes.",
            "**Distance vector** (RIP): each router tells its neighbours its distances (“routing by rumour”), using Bellman-Ford. RIP's metric is hop count, max **15** (16 = unreachable), updates every 30 s. Problem: slow convergence and **count to infinity**, reduced by split horizon, poison reverse and hold-down timers.",
            "**Link state** (OSPF, IS-IS): each router floods link-state advertisements so everyone has the **same full map**, then runs **Dijkstra** (shortest path first). It converges fast and scales with **areas** (area 0 is the backbone). OSPF's metric is cost based on bandwidth.",
            "**IGP vs EGP**: RIP, OSPF, IS-IS and EIGRP route **inside** an autonomous system (AS). **BGP** is the EGP that routes **between** ASes and holds the Internet together.",
            "**BGP** is a **path-vector** protocol over TCP 179. It chooses routes by **policy** (local preference, AS path length, MED and so on), not just shortest path. eBGP runs between ASes, iBGP within one.",
            "**Administrative distance** decides between protocols for the same prefix (on Cisco: connected 0, static 1, eBGP 20, OSPF 110, RIP 120). Inside a protocol, the lower metric wins."
          ],
          table: {
            head: ["", "RIP", "OSPF", "BGP"],
            rows: [
              ["Type", "Distance vector", "Link state", "Path vector"],
              ["Scope", "IGP (small networks)", "IGP (enterprise, ISP core)", "EGP (between ASes)"],
              ["Algorithm", "Bellman-Ford", "Dijkstra SPF", "Best-path selection by policy"],
              ["Metric", "Hop count (max 15)", "Cost (bandwidth based)", "Attributes: local pref, AS path …"],
              ["Transport", "UDP 520", "IP protocol 89", "TCP 179"],
              ["Convergence", "Slow", "Fast", "Slow but stable, policy driven"]
            ]
          },
          code: {
            title: "Link state (Dijkstra) vs distance vector (Bellman-Ford) (py)", lang: "py",
            src: `import heapq

links = {("A", "B"): 1, ("B", "C"): 2, ("A", "C"): 5, ("C", "D"): 1, ("B", "D"): 7}
graph = {}
for (u, v), w in links.items():
    graph.setdefault(u, {})[v] = w
    graph.setdefault(v, {})[u] = w

def dijkstra(src):                       # link state (OSPF): every router knows the full map
    dist, prev, pq = {src: 0}, {}, [(0, src)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v, w in graph[u].items():
            if d + w < dist.get(v, float("inf")):
                dist[v], prev[v] = d + w, u
                heapq.heappush(pq, (d + w, v))
    return dist, prev

def first_hop(prev, src, dst):
    while prev[dst] != src:
        dst = prev[dst]
    return dst

dist, prev = dijkstra("A")
print("Link state from A:", {n: (dist[n], first_hop(prev, "A", n)) for n in "BCD"})

# Distance vector (RIP): routers only swap distance tables with neighbours
nodes = sorted(graph)
table = {n: {m: (0 if n == m else float("inf")) for m in nodes} for n in nodes}
rounds = 0
changed = True
while changed:
    changed, rounds = False, rounds + 1
    for n in nodes:
        for nb, w in graph[n].items():
            for dst, d in table[nb].items():
                if w + d < table[n][dst]:
                    table[n][dst] = w + d
                    changed = True
print("Distance vector from A:", {d: table["A"][d] for d in "BCD"}, "rounds:", rounds)`,
            out: `Link state from A: {'B': (1, 'B'), 'C': (3, 'B'), 'D': (4, 'B')}
Distance vector from A: {'B': 1, 'C': 3, 'D': 4} rounds: 4`
          },
          tips: [
            "Both algorithms find the same shortest paths on a stable network; the difference is **what each router knows** (whole map vs neighbours' tables) and how fast bad news spreads.",
            "BGP mistakes and hijacks have caused famous outages (for example a route leak or withdrawal taking a big service offline). **RPKI** signs which AS may originate a prefix."
          ],
          qa: [
            ["Difference between distance vector and link state routing?", "In **distance vector** each router only knows its neighbours' distance tables and trusts them; it uses Bellman-Ford, is simple, but converges slowly and can count to infinity. In **link state** each router floods its link info so every router builds the **complete topology** and runs Dijkstra itself; it converges faster and avoids loops but uses more memory and CPU."],
            ["What is the count-to-infinity problem?", "After a link fails, two distance-vector routers can keep advertising the lost route to each other through themselves, increasing the metric by 1 each round until it hits “infinity” (16 in RIP). Fixes: **split horizon** (do not advertise a route back out the interface you learnt it from), **poison reverse** and **hold-down timers**."],
            ["Why does the Internet use BGP instead of OSPF between providers?", "Between organisations, the best route is a **business and policy decision** (who pays whom, who you trust), not the lowest cost. **BGP** carries the full AS path, which prevents loops and lets each AS apply its own policy. It also scales to ~1 million prefixes, where flooding a full link-state map would not work."]
          ]
        }
      ]
    },
    {
      g: "Transport layer: TCP & UDP",
      items: [
        {
          id: "tcp-udp", t: "TCP vs UDP, ports & sockets", level: "basic",
          tldr: "TCP gives a reliable, ordered byte stream over a connection; UDP sends independent datagrams with almost no overhead. Ports and sockets identify the process.",
          points: [
            "**Port**: 16-bit number that identifies a process on a host. **Well-known** 0–1023 (need root to bind on Unix), **registered** 1024–49151, **dynamic/ephemeral** 49152–65535 (Linux uses 32768–60999 by default).",
            "A TCP connection is identified by the **5-tuple**: protocol, source IP, source port, destination IP, destination port. That is why one server port (443) can hold many thousands of connections.",
            "**Socket** = an OS endpoint for one side (IP + port + protocol). A listening TCP socket creates a **new socket per accepted connection**.",
            "TCP is a **byte stream**: message boundaries are not kept, so apps need framing (length prefixes, delimiters, HTTP headers). UDP keeps datagram boundaries.",
            "Use UDP when **latency beats reliability** or the app does its own reliability: DNS, VoIP, video calls, games, DHCP, and **QUIC** (HTTP/3)."
          ],
          table: {
            head: ["Feature", "TCP", "UDP"],
            rows: [
              ["Connection", "Connection-oriented (handshake)", "Connectionless"],
              ["Reliability", "ACKs, retransmission, checksums", "Checksum only; lost data stays lost"],
              ["Ordering", "In-order byte stream", "No ordering; datagrams"],
              ["Flow / congestion control", "Yes / yes", "No (app must be careful)"],
              ["Header size", "20–60 bytes", "8 bytes"],
              ["Broadcast / multicast", "No", "Yes"],
              ["Typical uses", "HTTP/1.1 & 2, SSH, SMTP, DB connections", "DNS, DHCP, VoIP, streaming, games, QUIC"]
            ]
          },
          code: {
            title: "UDP datagram vs TCP connection on loopback (py)", lang: "py",
            src: `import socket

# UDP: no connection, each datagram stands alone
srv = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
srv.bind(("127.0.0.1", 0))                 # port 0 = let the OS pick a free port
cli = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
cli.sendto(b"hello", srv.getsockname())
data, addr = srv.recvfrom(1024)
print("UDP got", data, "from loopback:", addr[0])

# TCP: listen -> accept gives a NEW socket per connection
lst = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
lst.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
lst.bind(("127.0.0.1", 0))
lst.listen()
c = socket.create_connection(lst.getsockname())   # 3-way handshake happens here
conn, peer = lst.accept()
c.sendall(b"GET / HTTP/1.1\\r\\n\\r\\n")
print("TCP got", conn.recv(1024)[:14])
print("same listening port, new socket:", conn.getsockname() == lst.getsockname(), conn is not lst)
for s in (srv, cli, c, conn, lst):
    s.close()`,
            out: `UDP got b'hello' from loopback: 127.0.0.1
TCP got b'GET / HTTP/1.1'
same listening port, new socket: True True`
          },
          tips: [
            "Ports to know: 20/21 FTP, 22 SSH, 23 Telnet, 25 SMTP, 53 DNS, 67/68 DHCP, 80 HTTP, 110 POP3, 143 IMAP, 443 HTTPS, 3306 MySQL, 5432 PostgreSQL, 6379 Redis.",
            "A single `recv()` on TCP may return half a message or two messages glued together. Always loop and frame."
          ],
          qa: [
            ["Difference between TCP and UDP?", "**TCP** is connection-oriented and **reliable**: handshake, sequence numbers, ACKs, retransmissions, ordering, flow and congestion control. **UDP** is connectionless and **best effort**: it just adds ports and a checksum to IP.\nTCP suits data that must arrive intact (web, files, DB). UDP suits real-time or request/response traffic where a late packet is useless or the app handles loss itself (DNS, calls, games, QUIC)."],
            ["Why does DNS use UDP?", "A typical query and answer fit in one small packet, so UDP avoids the **handshake round trip** and connection state on busy resolvers. DNS falls back to **TCP** when a response is truncated (TC bit), and for zone transfers; DoT and DoH run over TCP/TLS or QUIC."],
            ["How can a server handle 10,000 clients on port 443?", "Connections are distinguished by the **5-tuple**, not the server port. Every client has a different source IP:port, so each gets its own socket. The real limits are file descriptors, memory and CPU, handled with event-driven I/O (epoll/kqueue)."]
          ]
        },
        {
          id: "tcp-handshake", t: "TCP 3-way handshake, 4-way termination & TIME_WAIT", level: "mid",
          tldr: "SYN, SYN-ACK, ACK opens a connection and syncs sequence numbers; FIN/ACK in each direction closes it; the active closer waits in TIME_WAIT.",
          points: [
            "**Handshake**: client sends SYN (seq = x) → server replies SYN-ACK (seq = y, ack = x+1) → client sends ACK (ack = y+1). Both sides now know each other's **initial sequence number (ISN)**, window and options (MSS, window scale, SACK, timestamps).",
            "ISNs are **random** to stop attackers guessing them and to avoid confusion with old segments. Three messages are the minimum for both sides to confirm both ISNs.",
            "**Termination**: each direction is closed separately (TCP is full duplex). FIN → ACK, then FIN → ACK. The middle two can be combined into FIN-ACK, making it 3 segments. **Half-close**: one side can stop sending but still receive.",
            "**TIME_WAIT** (active closer): waits **2 × MSL** so (1) the final ACK can be resent if lost and (2) delayed old segments die before the same 5-tuple is reused. Linux uses a fixed 60 s.",
            "**CLOSE_WAIT** (passive closer): the peer has sent FIN and the app has not called `close()` yet. Many CLOSE_WAIT sockets = an **application bug** (leaked connections).",
            "**RST** aborts a connection at once: sent to a closed port, by a firewall, or when an app closes with unread data. **SYN flood** attacks fill the half-open queue; **SYN cookies** defend against it."
          ],
          code: {
            title: "TCP state transitions (py)", lang: "py",
            src: `# Subset of the TCP state machine (RFC 9293)
T = {
    ("CLOSED", "connect/send SYN"): "SYN_SENT",
    ("LISTEN", "recv SYN/send SYN+ACK"): "SYN_RCVD",
    ("SYN_SENT", "recv SYN+ACK/send ACK"): "ESTABLISHED",
    ("SYN_RCVD", "recv ACK"): "ESTABLISHED",
    ("ESTABLISHED", "close/send FIN"): "FIN_WAIT_1",
    ("ESTABLISHED", "recv FIN/send ACK"): "CLOSE_WAIT",
    ("FIN_WAIT_1", "recv ACK"): "FIN_WAIT_2",
    ("FIN_WAIT_2", "recv FIN/send ACK"): "TIME_WAIT",
    ("CLOSE_WAIT", "close/send FIN"): "LAST_ACK",
    ("LAST_ACK", "recv ACK"): "CLOSED",
    ("TIME_WAIT", "2*MSL timeout"): "CLOSED",
}

def run(name, state, events):
    path = [state]
    for e in events:
        state = T[(state, e)]
        path.append(state)
    print(f"{name}: " + " -> ".join(path))

run("client", "CLOSED", ["connect/send SYN", "recv SYN+ACK/send ACK",
                         "close/send FIN", "recv ACK", "recv FIN/send ACK", "2*MSL timeout"])
run("server", "LISTEN", ["recv SYN/send SYN+ACK", "recv ACK",
                         "recv FIN/send ACK", "close/send FIN", "recv ACK"])`,
            out: `client: CLOSED -> SYN_SENT -> ESTABLISHED -> FIN_WAIT_1 -> FIN_WAIT_2 -> TIME_WAIT -> CLOSED
server: LISTEN -> SYN_RCVD -> ESTABLISHED -> CLOSE_WAIT -> LAST_ACK -> CLOSED`
          },
          tips: [
            "Lots of TIME_WAIT on a client or proxy can exhaust ephemeral ports. Fix with **connection pooling / keep-alive**, more source IPs, or Linux `net.ipv4.tcp_tw_reuse` for outgoing connections. Do not shorten it blindly.",
            "Use `ss -tan` (Linux) or `netstat -an` to count sockets per state."
          ],
          qa: [
            ["Explain the TCP 3-way handshake.", "**SYN**: client picks a random ISN x and asks to connect. **SYN-ACK**: server acknowledges x+1 and sends its own ISN y. **ACK**: client acknowledges y+1. Both sides have now agreed on sequence numbers and options like MSS and window scaling, and data can flow. It costs **one RTT** before the first request."],
            ["Why three messages and not two?", "Each side must send its ISN and get it acknowledged. With two messages the server would never know the client received its ISN, and an **old duplicate SYN** could open a ghost connection. The third message confirms the server's ISN, and the server's ACK of x is piggybacked on its SYN."],
            ["Why is termination four steps?", "TCP is **full duplex**, so each direction closes independently. When the server gets the client's FIN it ACKs immediately, but may still have data to send; it sends its own FIN only when the application closes. If it has nothing left, the ACK and FIN can be combined."],
            ["What is TIME_WAIT and why does it exist?", "The state the **side that closes first** enters after sending the last ACK. It lasts **2 × MSL** so the final ACK can be retransmitted if the peer's FIN arrives again, and so that delayed segments from this connection cannot be accepted by a new connection with the same 5-tuple."],
            ["Your server shows thousands of CLOSE_WAIT sockets. What's wrong?", "The clients have closed, but **your application never called close()** on those sockets: a leaked connection, an exception path that skips cleanup, or a stuck worker. It is not a kernel tuning issue; fix the code (try/finally, `with`, pool timeouts)."]
          ],
          hood: {
            impl: "Each side keeps a Transmission Control Block (state, send/receive sequence numbers, windows, timers) and moves through the RFC 9293 state machine as segments arrive.",
            diagram: `Client                                         Server
CLOSED                                         LISTEN
  │ ── SYN seq=x ──────────────────────────────►  │
SYN_SENT                                       SYN_RCVD
  │ ◄───────────────── SYN+ACK seq=y ack=x+1 ──── │
  │ ── ACK ack=y+1 ────────────────────────────►  │
ESTABLISHED         (data flows both ways)     ESTABLISHED
  │ ── FIN ────────────────────────────────────►  │
FIN_WAIT_1                                     CLOSE_WAIT
  │ ◄─────────────────────────────────── ACK ──── │
FIN_WAIT_2                (server app closes)     │
  │ ◄─────────────────────────────────── FIN ──── │
TIME_WAIT                                      LAST_ACK
  │ ── ACK ────────────────────────────────────►  │
  │ (wait 2×MSL)                               CLOSED
CLOSED`,
            points: [
              "Incomplete handshakes sit in the **SYN queue**; completed ones wait in the **accept queue** until the app calls `accept()`. The `listen(backlog)` value bounds the accept queue.",
              "**SYN cookies** encode the connection details into the server's ISN, so the server stores nothing until the final ACK proves the client is real.",
              "**TCP Fast Open** lets a returning client send data in the SYN using a cookie, saving a round trip; TLS 1.3 0-RTT and QUIC solve the same problem higher up."
            ]
          }
        },
        {
          id: "tcp-reliability", t: "TCP reliability & flow control (sliding window)", level: "mid",
          tldr: "Sequence numbers, cumulative ACKs, timers and retransmission make TCP reliable; the receiver's advertised window stops a fast sender from overflowing it.",
          points: [
            "Every **byte** has a sequence number. The ACK number is the **next byte expected** (cumulative), so one ACK confirms everything before it.",
            "**Retransmission timeout (RTO)** is computed from smoothed RTT and its variance (SRTT + 4×RTTVAR) and doubles on each timeout (**exponential backoff**).",
            "**Fast retransmit**: 3 duplicate ACKs mean a segment was probably lost while later ones arrived, so resend it without waiting for the RTO. **SACK** tells the sender exactly which blocks arrived.",
            "**Sliding window**: the sender may have up to `min(rwnd, cwnd)` unacknowledged bytes in flight. As ACKs arrive, the window slides forward. Go-Back-N resends everything after a loss; Selective Repeat (what TCP with SACK effectively does) resends only the gaps.",
            "**Flow control**: the receiver advertises **rwnd** (free buffer space) in every ACK. rwnd = 0 stops the sender, which then sends **window probes**. The **window scale** option lifts the 64 KB header limit to about 1 GB.",
            "Efficiency tweaks: **delayed ACKs** (ACK every 2nd segment or after a short delay) and **Nagle's algorithm** (merge small writes while data is unacknowledged). Their combination can add latency, so interactive apps set `TCP_NODELAY`."
          ],
          code: {
            title: "Sliding window with a lost segment (py)", lang: "py",
            src: `# Sliding window with cumulative ACKs (Go-Back-N style). Segment 2 is lost once.
WINDOW, TOTAL = 4, 8
lost_once = {2}
base, rnd = 0, 0
expected = 0                       # receiver: next in-order segment it wants

while base < TOTAL:
    rnd += 1
    sent = list(range(base, min(base + WINDOW, TOTAL)))
    dropped = []
    for seq in sent:
        if seq in lost_once:
            lost_once.discard(seq)
            continue                       # lost in the network
        if seq == expected:
            expected += 1                  # in order: deliver to the app
        else:
            dropped.append(seq)            # out of order: GBN receiver discards
    ack = expected                         # cumulative ACK = next segment expected
    note = f" (discarded {dropped}, resend from {ack})" if dropped else ""
    print(f"round {rnd}: sent {sent} -> ACK {ack}{note}")
    base = ack                             # window slides up to the ACK`,
            out: `round 1: sent [0, 1, 2, 3] -> ACK 2 (discarded [3], resend from 2)
round 2: sent [2, 3, 4, 5] -> ACK 6
round 3: sent [6, 7] -> ACK 8`
          },
          tips: [
            "Flow control is about the **receiver**; congestion control is about the **network**. The sender uses the smaller of the two windows.",
            "Checksums catch corruption, sequence numbers catch duplicates and reordering, ACK + timers catch loss. Name all three when asked “how is TCP reliable?”."
          ],
          qa: [
            ["How does TCP guarantee reliable delivery?", "With **sequence numbers** (detect order, gaps and duplicates), **cumulative ACKs** (confirm receipt), **retransmission** on timeout or 3 duplicate ACKs, **checksums** (detect corruption) and **flow control** (do not overflow the receiver). The receiver reorders and delivers a clean byte stream to the app."],
            ["What is the sliding window protocol?", "The sender may send several segments **without waiting for each ACK**, up to the window size. When the oldest bytes are acknowledged, the window **slides** forward and more can be sent. This keeps the pipe full instead of stop-and-wait, where throughput would be one segment per RTT."],
            ["Go-Back-N vs Selective Repeat?", "In **Go-Back-N** the receiver discards out-of-order segments and the sender resends **everything** from the lost one onwards: simple, but wasteful. In **Selective Repeat** the receiver buffers out-of-order data and only the **missing** segments are resent. TCP with **SACK** behaves like selective repeat."]
          ]
        },
        {
          id: "congestion", t: "Congestion control & bandwidth-delay product", level: "adv",
          tldr: "TCP probes for capacity with a congestion window: exponential slow start, then additive increase, and multiplicative decrease on loss (AIMD). CUBIC and BBR are modern variants.",
          points: [
            "**cwnd** limits data in flight from the sender's view of the network. Effective window = `min(cwnd, rwnd)`. Initial window is usually **10 MSS** (RFC 6928).",
            "**Slow start**: cwnd doubles every RTT (+1 MSS per ACK) until it reaches **ssthresh**. **Congestion avoidance**: +1 MSS per RTT (additive increase).",
            "On **3 duplicate ACKs** (mild loss): ssthresh = cwnd/2, cwnd ≈ ssthresh (**fast recovery**, Reno). On **timeout** (severe): ssthresh = cwnd/2, cwnd = 1, back to slow start.",
            "**AIMD** (additive increase, multiplicative decrease) makes competing flows converge to a fair share.",
            "**CUBIC** (Linux default, RFC 9438) grows cwnd as a cubic function of time since the last loss, so it refills big, high-latency pipes quickly. **BBR** (Google) is model-based: it estimates **bottleneck bandwidth and min RTT** instead of treating loss as the signal, which helps on lossy links and avoids filling buffers (**bufferbloat**).",
            "**ECN** lets routers mark packets instead of dropping them, so senders slow down without loss.",
            "**Bandwidth-delay product (BDP)** = bandwidth × RTT = bytes that must be in flight to fill the link. Max throughput of one flow ≈ window / RTT."
          ],
          table: {
            head: ["Algorithm", "Signal", "Growth", "Notes"],
            rows: [
              ["Reno / NewReno", "Packet loss", "Linear (AIMD)", "Classic textbook behaviour"],
              ["CUBIC", "Packet loss", "Cubic in time since last loss", "Default on Linux, Windows and macOS"],
              ["BBR", "Measured bandwidth and RTT", "Paces at the estimated bottleneck rate", "Used by Google/YouTube; v2/v3 improve fairness"],
              ["Vegas", "Rising RTT (delay)", "Linear", "Backs off early; loses to loss-based flows"]
            ]
          },
          code: [
            {
              title: "Reno cwnd per RTT (py)", lang: "py",
              src: `# TCP Reno-style congestion window per RTT (in MSS units)
cwnd, ssthresh = 1, 16
trace = []
for rtt in range(1, 15):
    event = {7: "3dupacks", 11: "timeout"}.get(rtt)
    trace.append(f"{rtt}:{cwnd}")
    if event == "3dupacks":              # fast retransmit + fast recovery
        ssthresh = max(cwnd // 2, 2)
        cwnd = ssthresh
        trace[-1] += "(3dup)"
    elif event == "timeout":             # severe: back to slow start
        ssthresh = max(cwnd // 2, 2)
        cwnd = 1
        trace[-1] += "(RTO)"
    elif cwnd < ssthresh:
        cwnd = min(cwnd * 2, ssthresh)   # slow start: exponential
    else:
        cwnd += 1                        # congestion avoidance: additive increase
print(" ".join(trace))
print("final ssthresh:", ssthresh)`,
              out: `1:1 2:2 3:4 4:8 5:16 6:17 7:18(3dup) 8:9 9:10 10:11 11:12(RTO) 12:1 13:2 14:4
final ssthresh: 6`
            },
            {
              title: "Bandwidth-delay product math (py)", lang: "py",
              src: `def bdp_bytes(bandwidth_bps, rtt_ms):
    return bandwidth_bps * (rtt_ms / 1000) / 8

link, rtt = 1_000_000_000, 80           # 1 Gbps, 80 ms RTT
bdp = bdp_bytes(link, rtt)
print(f"BDP = {bdp / 1e6:.0f} MB must be in flight to fill the pipe")

for window in (65_535, 4 * 1024 * 1024):          # no window scaling vs 4 MiB
    throughput = window * 8 / (rtt / 1000)         # max = window / RTT
    print(f"window {window:>9} B -> max {throughput / 1e6:7.1f} Mbps")

# Transmission vs propagation delay for one 1500-byte packet over 2000 km of fibre
tx = 1500 * 8 / link * 1e6                         # microseconds
prop = 2_000_000 / 2e8 * 1e3                       # ms, light in fibre ~ 2e8 m/s
print(f"transmission {tx:.0f} us, propagation {prop:.0f} ms")`,
              out: `BDP = 10 MB must be in flight to fill the pipe
window     65535 B -> max     6.6 Mbps
window   4194304 B -> max   419.4 Mbps
transmission 12 us, propagation 10 ms`
            }
          ],
          tips: [
            "Plotted over time, Reno's cwnd has the famous **saw-tooth** shape.",
            "A long fat network (high bandwidth, high RTT) needs **window scaling** and big socket buffers, or a single flow will never fill it no matter how fast the link is."
          ],
          qa: [
            ["Difference between flow control and congestion control?", "**Flow control** protects the **receiver**: it advertises `rwnd`, how much buffer space it has. **Congestion control** protects the **network**: the sender keeps its own `cwnd` estimate of what the path can carry and shrinks it on loss or delay. The sender obeys the smaller of the two."],
            ["Explain slow start and AIMD.", "A new connection does not know the path capacity, so in **slow start** cwnd starts small and **doubles every RTT** until it hits ssthresh or sees loss. After that, **congestion avoidance** adds about 1 MSS per RTT (**additive increase**). On loss it halves (**multiplicative decrease**). This probing finds capacity and shares it fairly among flows."],
            ["What is the bandwidth-delay product and why does it matter?", "**BDP = bandwidth × RTT**: how many bytes are “on the wire” when the link is full. A 1 Gbps path with 80 ms RTT has a BDP of 10 MB. If the window is smaller than that, throughput is capped at **window/RTT** (64 KB / 80 ms ≈ 6.6 Mbps), so you need window scaling and larger buffers."],
            ["How is BBR different from CUBIC?", "**CUBIC** is **loss-based**: it grows until packets drop, so it tends to fill router buffers and suffers on lossy links. **BBR** is **model-based**: it measures the bottleneck bandwidth and minimum RTT and paces packets at that rate, keeping queues short. It gets better throughput on lossy, long paths but early versions could be unfair to CUBIC flows."]
          ]
        }
      ]
    },
    {
      g: "Application layer: DNS, HTTP, TLS & WebSockets",
      items: [
        {
          id: "dns", t: "DNS: resolution, records, caching & TTL", level: "mid",
          tldr: "DNS is the Internet's distributed, cached phone book: a recursive resolver walks root → TLD → authoritative servers and caches each answer for its TTL.",
          points: [
            "**Stub resolver** (your OS) asks a **recursive resolver** (ISP, 8.8.8.8, 1.1.1.1), which does the work. It asks the **root** servers (13 named letters, hundreds of anycast instances), then the **TLD** servers (`.com`), then the domain's **authoritative** server.",
            "**Recursive** query: “give me the final answer”. **Iterative** query: “tell me who to ask next” (what resolvers do with root and TLD servers).",
            "Caching happens everywhere: browser, OS, router, resolver. Each record has a **TTL** in seconds. Low TTL = faster changes, more queries; high TTL = fewer queries, slower failover. **Negative** answers (NXDOMAIN) are cached too, per the SOA.",
            "Uses UDP/TCP **53**. Privacy-focused variants: **DoT** (TLS, port 853) and **DoH** (HTTPS, 443).",
            "**DNSSEC** signs records so resolvers can verify they came from the zone owner. It gives integrity, not confidentiality.",
            "DNS also powers load balancing and failover: multiple A records (round robin), **GeoDNS** / latency-based routing, and **anycast** resolvers."
          ],
          table: {
            title: "Record types",
            head: ["Type", "Maps", "Example use"],
            rows: [
              ["A / AAAA", "Name → IPv4 / IPv6", "`api.example.com → 203.0.113.10`"],
              ["CNAME", "Name → another name (alias)", "`www → example.com`; not allowed at the zone apex"],
              ["MX", "Domain → mail servers with priority", "Email delivery"],
              ["NS", "Zone → its authoritative name servers", "Delegation from the TLD"],
              ["TXT", "Free text", "SPF, DKIM, DMARC, domain verification"],
              ["SOA", "Zone metadata", "Primary NS, serial, negative-cache TTL"],
              ["PTR", "IP → name (reverse DNS)", "Mail server reputation, logs"],
              ["SRV / CAA", "Service host:port / allowed CAs", "SIP, XMPP / which CA may issue certs"]
            ]
          },
          code: [
            {
              title: "Build and parse a DNS query message (py)", lang: "py",
              src: `import struct

def build_query(name, qtype=1, txid=0xBEEF):
    # Header: id, flags (RD=1), QDCOUNT=1, AN/NS/AR=0
    header = struct.pack("!HHHHHH", txid, 0x0100, 1, 0, 0, 0)
    qname = b"".join(bytes([len(p)]) + p.encode() for p in name.split(".")) + b"\\x00"
    return header + qname + struct.pack("!HH", qtype, 1)    # QTYPE, QCLASS=IN

def parse_header(msg):
    txid, flags, qd, an, ns, ar = struct.unpack("!HHHHHH", msg[:12])
    return {"id": hex(txid), "QR": flags >> 15, "RD": (flags >> 8) & 1,
            "rcode": flags & 0xF, "questions": qd, "answers": an}

q = build_query("www.example.com")
print(len(q), "bytes:", q[12:29])
print(parse_header(q))

# A fake reply header: QR=1 (response), RD=1, RA=1, rcode=3 (NXDOMAIN)
reply = struct.pack("!HHHHHH", 0xBEEF, 0x8183, 1, 0, 0, 0)
print(parse_header(reply))`,
              out: `33 bytes: b'\\x03www\\x07example\\x03com\\x00'
{'id': '0xbeef', 'QR': 0, 'RD': 1, 'rcode': 0, 'questions': 1, 'answers': 0}
{'id': '0xbeef', 'QR': 1, 'RD': 1, 'rcode': 3, 'questions': 1, 'answers': 0}`
            },
            {
              title: "TTL-based caching (py)", lang: "py",
              src: `# A resolver cache honours TTL: answer from cache until it expires
cache = {}

def resolve(name, now, upstream):
    hit = cache.get(name)
    if hit and hit[1] > now:
        return f"t={now:>3}s {name} -> {hit[0]} (cache, {hit[1] - now}s left)"
    ip, ttl = upstream[name]
    cache[name] = (ip, now + ttl)
    return f"t={now:>3}s {name} -> {ip} (recursive lookup, TTL {ttl})"

upstream = {"api.example.com": ("203.0.113.10", 60)}
for t in (0, 30, 59, 60):
    print(resolve("api.example.com", t, upstream))`,
              out: `t=  0s api.example.com -> 203.0.113.10 (recursive lookup, TTL 60)
t= 30s api.example.com -> 203.0.113.10 (cache, 30s left)
t= 59s api.example.com -> 203.0.113.10 (cache, 1s left)
t= 60s api.example.com -> 203.0.113.10 (recursive lookup, TTL 60)`
            }
          ],
          tips: [
            "Before a migration, **lower the TTL** a day ahead (to e.g. 60 s), switch the record, then raise it again.",
            "“DNS propagation” is really just **old cached answers expiring**; nothing is pushed.",
            "Debug with `dig +trace example.com` (full walk) or `dig @1.1.1.1 example.com AAAA`."
          ],
          qa: [
            ["How does DNS resolution work?", "The browser and OS check their **caches**. On a miss, the stub resolver asks the **recursive resolver**. If it has nothing cached, it asks a **root server**, which refers it to the **.com TLD servers**, which refer it to the domain's **authoritative server**, which returns the A/AAAA record. The resolver caches every step for its TTL and returns the answer."],
            ["Difference between A and CNAME records?", "An **A record** maps a name directly to an IPv4 address (AAAA for IPv6). A **CNAME** makes the name an alias of another name, which is then resolved. A CNAME cannot coexist with other records at the same name, so it cannot be used at the zone apex; providers offer ALIAS/ANAME or CNAME flattening for that."],
            ["Recursive vs iterative DNS queries?", "In a **recursive** query the client asks the server to return the final answer, and the server does all the lookups (client → resolver). In an **iterative** query the server returns the best referral it has (“ask these .com servers”), and the asker follows it (resolver → root/TLD)."],
            ["You changed a DNS record but some users still hit the old server. Why?", "Resolvers and clients are still serving the **cached record until its TTL expires**, and some clients (JVMs, browsers, apps) cache longer than TTL. Wait for the old TTL, keep the old server running during the switch, and lower TTLs before future changes."]
          ],
          hood: {
            impl: "The resolver follows referrals from the root down, caching NS records and glue on the way, so later lookups in the same TLD or zone skip the upper steps.",
            diagram: `┌────────┐ 1 www.example.com? ┌────────────────────┐
│ Stub   │ ─────────────────► │ Recursive resolver │
│(OS/app)│ ◄───────────────── │  (cache + TTLs)    │
└────────┘ 8 A 93.184.215.14  └─────────┬──────────┘
                     2 ask root │ ▲ 3 "ask .com NS"
                                ▼ │
                          ┌────────────┐
                          │ Root (.)   │
                          └────────────┘
                     4 ask .com │ ▲ 5 "ask ns1.example.com"
                                ▼ │
                          ┌────────────┐
                          │ .com TLD   │
                          └────────────┘
                     6 ask auth │ ▲ 7 A record, TTL 3600
                                ▼ │
                          ┌──────────────────┐
                          │ example.com auth │
                          └──────────────────┘`,
            points: [
              "Queries carry a random 16-bit **transaction ID** and come from a **random source port**; both must match the reply, which makes blind spoofing much harder.",
              "**Glue records** give the IP of a name server that lives inside the zone it serves (ns1.example.com), breaking the chicken-and-egg loop.",
              "Responses larger than 512 bytes use **EDNS(0)** to advertise bigger UDP buffers, or fall back to TCP when truncated."
            ]
          }
        },
        {
          id: "http-versions", t: "HTTP/1.1 vs HTTP/2 vs HTTP/3 (QUIC)", level: "mid",
          tldr: "Same HTTP semantics, different wire formats: HTTP/1.1 is text over TCP, HTTP/2 multiplexes binary streams over one TCP connection, and HTTP/3 does it over QUIC on UDP.",
          points: [
            "Semantics (methods, status codes, headers, caching) are shared by all versions (RFC 9110/9111). Only the **framing and transport** differ.",
            "**HTTP/1.1**: text, **persistent connections** (keep-alive) by default, but one outstanding request per connection in practice. This causes **head-of-line (HOL) blocking**, so browsers open ~6 connections per host.",
            "**HTTP/2**: binary **frames** on many **streams** in one TCP connection (multiplexing), **HPACK** header compression, stream priorities. Server push existed but browsers have dropped it; `103 Early Hints` replaces it. Browsers require TLS for it (ALPN `h2`).",
            "HTTP/2 still suffers **TCP-level HOL blocking**: one lost TCP segment stalls every stream until it is retransmitted.",
            "**HTTP/3** runs on **QUIC** (RFC 9000/9114): UDP-based, TLS 1.3 built in, streams are independent so loss affects only one stream, **1-RTT** setup (0-RTT on resumption), **connection migration** by connection ID (Wi-Fi → mobile), **QPACK** headers.",
            "Discovery: servers advertise HTTP/3 with an `Alt-Svc` header or an **HTTPS DNS record**; clients fall back to HTTP/2 if UDP is blocked."
          ],
          table: {
            head: ["", "HTTP/1.1", "HTTP/2", "HTTP/3"],
            rows: [
              ["Transport", "TCP (+ TLS optional)", "TCP + TLS (in browsers)", "QUIC over UDP (TLS 1.3 inside)"],
              ["Format", "Text", "Binary frames", "Binary frames on QUIC streams"],
              ["Multiplexing", "No (several connections)", "Yes, one connection", "Yes, independent streams"],
              ["HOL blocking", "HTTP and TCP level", "TCP level only", "None across streams"],
              ["Header compression", "None", "HPACK", "QPACK"],
              ["Handshake to first byte", "TCP + TLS 1.3 = 2 RTT", "2 RTT", "1 RTT, 0-RTT on resume"],
              ["Connection migration", "No", "No", "Yes (connection IDs)"]
            ]
          },
          code: {
            title: "URL parsing and the request line (py)", lang: "py",
            src: `from urllib.parse import urlsplit, parse_qs

u = urlsplit("https://user@shop.example.com:8443/cart/items?id=42&sort=asc#reviews")
print(u.scheme, u.hostname, u.port, u.username)
print(u.path, parse_qs(u.query), u.fragment)

# Default ports when the URL has none
DEFAULT = {"http": 80, "https": 443, "ws": 80, "wss": 443}
v = urlsplit("https://example.com/")
print(v.port, "->", v.port or DEFAULT[v.scheme])

# The fragment is never sent to the server; this is the HTTP/1.1 request line + Host
req = f"GET {u.path}?{u.query} HTTP/1.1\\r\\nHost: {u.hostname}:{u.port}\\r\\n\\r\\n"
print(repr(req))`,
            out: `https shop.example.com 8443 user
/cart/items {'id': ['42'], 'sort': ['asc']} reviews
None -> 443
'GET /cart/items?id=42&sort=asc HTTP/1.1\\r\\nHost: shop.example.com:8443\\r\\n\\r\\n'`
          },
          tips: [
            "HTTP/1.1 tricks like domain sharding, sprites and bundling everything hurt under HTTP/2, because they defeat multiplexing and caching.",
            "The URL **fragment** (`#reviews`) never leaves the browser."
          ],
          qa: [
            ["Main differences between HTTP/1.1 and HTTP/2?", "HTTP/2 keeps the same methods, headers and status codes but changes the wire format: **binary framing**, **multiplexing** many requests over **one TCP connection**, **HPACK** header compression and priorities. This removes HTTP-level head-of-line blocking and the need for 6 parallel connections."],
            ["Why was HTTP/3 built on UDP?", "HTTP/2 still has **TCP head-of-line blocking**: TCP delivers bytes in order, so one lost packet stalls all streams. Changing TCP is nearly impossible because it lives in OS kernels and middleboxes. **QUIC** implements reliable, independent streams, congestion control and TLS 1.3 in user space on top of UDP, so it can evolve quickly and set up a connection in 1 RTT."],
            ["What is head-of-line blocking?", "When one delayed item blocks everything queued behind it. In **HTTP/1.1** a slow response blocks the next request on that connection. In **HTTP/2** a lost **TCP packet** blocks all multiplexed streams. **HTTP/3** fixes the transport-level case because each QUIC stream is delivered independently."]
          ]
        },
        {
          id: "tls", t: "HTTPS, TLS 1.3, certificates & crypto basics", level: "adv",
          tldr: "HTTPS is HTTP over TLS. TLS uses asymmetric crypto and certificates to authenticate the server and agree a key, then encrypts data with fast symmetric ciphers.",
          points: [
            "**Symmetric** crypto (AES-GCM, ChaCha20-Poly1305) uses one shared key: fast, used for bulk data. **Asymmetric** crypto (RSA, ECDSA, Ed25519, ECDHE) uses a public/private key pair: slow, used for **key exchange and signatures**. TLS combines them.",
            "**TLS 1.3** (RFC 8446): **1-RTT** full handshake, optional **0-RTT** on resumption (replayable, so only for idempotent requests). Removed RSA key transport, CBC, RC4, SHA-1 and renegotiation. Key exchange is always (EC)DHE, so it always has **forward secrecy**.",
            "**Certificate** = the server's public key + domain names (SAN) + validity, **signed by a CA**. The client builds a **chain** (leaf → intermediate → root in its trust store) and checks signatures, dates, hostname and revocation (OCSP/CRL).",
            "**PKI** = CAs, trust stores, issuance and revocation. **Certificate Transparency** logs make every issued cert public. Free automated certs come from ACME CAs like Let's Encrypt; CA/Browser Forum rules are cutting maximum certificate lifetimes in steps, so automate renewal.",
            "**SNI** sends the hostname in the ClientHello so one IP can serve many certs; **ALPN** negotiates `h2` or `http/1.1`. **ECH** (Encrypted ClientHello) hides SNI where supported.",
            "**mTLS**: the client also presents a certificate. Common for service-to-service auth (service meshes, zero trust).",
            "**HSTS** tells browsers to always use HTTPS for a domain, blocking SSL-stripping downgrades."
          ],
          table: {
            head: ["", "Symmetric", "Asymmetric"],
            rows: [
              ["Keys", "One shared secret key", "Public + private key pair"],
              ["Speed", "Very fast (hardware AES)", "Much slower"],
              ["Used for", "Encrypting the data stream", "Key agreement, signatures, certificates"],
              ["Examples", "AES-GCM, ChaCha20-Poly1305", "RSA, ECDSA, Ed25519, (EC)DH"],
              ["Main problem", "How to share the key safely", "Cost; needs PKI to trust public keys"]
            ]
          },
          code: {
            title: "Toy Diffie-Hellman, RSA and HMAC (py)", lang: "py",
            src: `import hashlib, hmac

# Diffie-Hellman (toy numbers; real TLS 1.3 uses X25519 or 2048+ bit groups)
p, g = 23, 5
a, b = 6, 15                       # private keys, never sent
A, B = pow(g, a, p), pow(g, b, p)  # public values, sent in the clear
print("public:", A, B, "shared:", pow(B, a, p), pow(A, b, p))

# RSA (toy): encrypt with public key, decrypt with private key; sign = reverse
P, Q, e = 61, 53, 17
n, phi = P * Q, (P - 1) * (Q - 1)
d = pow(e, -1, phi)                # modular inverse (Python 3.8+)
msg = 65
cipher = pow(msg, e, n)
print("n", n, "d", d, "cipher", cipher, "plain", pow(cipher, d, n))
sig = pow(msg, d, n)
print("signature valid:", pow(sig, e, n) == msg)

# Symmetric side: same key both ends; HMAC gives integrity + authenticity
key = hashlib.sha256(str(pow(B, a, p)).encode()).digest()
tag = hmac.new(key, b"GET /", hashlib.sha256).hexdigest()[:16]
print("hmac", tag, hmac.compare_digest(tag, hmac.new(key, b"GET /", hashlib.sha256).hexdigest()[:16]))`,
            out: `public: 8 19 shared: 2 2
n 3233 d 2753 cipher 2790 plain 65
signature valid: True
hmac cc3cab839310001a True`
          },
          tips: [
            "**Encryption** hides data; **hashing** is one-way (integrity); **signing** proves who produced data. Keep them distinct in answers.",
            "TLS 1.3 0-RTT data can be **replayed** by an attacker. Servers should accept only safe, idempotent requests in early data."
          ],
          qa: [
            ["Walk through the TLS 1.3 handshake.", "**ClientHello**: supported ciphers, key shares (e.g. X25519 public key), SNI, ALPN. **ServerHello**: chosen cipher and the server's key share. Both now compute the shared secret, so everything after is encrypted: **EncryptedExtensions**, **Certificate**, **CertificateVerify** (signature proving it owns the key) and **Finished**. The client checks the chain and signature, sends its **Finished**, and app data flows: **one round trip** in total."],
            ["Symmetric vs asymmetric encryption: why does TLS use both?", "**Asymmetric** crypto solves key distribution and authentication (anyone can use a public key, only the owner can sign), but it is slow. **Symmetric** crypto is fast but needs a shared key. TLS uses asymmetric crypto **once** to authenticate and agree a key, then symmetric crypto for all the data."],
            ["What is forward secrecy?", "Session keys come from **ephemeral** Diffie-Hellman keys that are thrown away after the handshake. If the server's long-term private key is stolen later, past recorded traffic **still cannot be decrypted**. TLS 1.2 with RSA key exchange lacked this; TLS 1.3 makes it mandatory."],
            ["How does a browser know a certificate is valid?", "It checks the **chain of signatures** up to a root CA in its trust store, that the certificate is **within its validity dates**, that the **hostname matches a SAN** entry, that it is allowed for server auth, that it is **not revoked**, and (in Chrome/Safari) that it appears in **Certificate Transparency** logs."]
          ],
          hood: {
            impl: "TLS 1.3 sends the key share in the very first message, so both sides can derive handshake keys after one flight and encrypt the rest of the handshake, including the certificate.",
            diagram: `Client                                            Server
  │ ClientHello                                        │
  │  + key_share (X25519 pub), SNI, ALPN, ciphers ───► │
  │                                                    │
  │ ◄─── ServerHello + key_share (server pub)          │
  │      ── encrypted from here on ──                  │
  │ ◄─── EncryptedExtensions (ALPN = h2)               │
  │ ◄─── Certificate (chain)                           │
  │ ◄─── CertificateVerify (signature over handshake)  │
  │ ◄─── Finished (MAC over transcript)                │
  │                                                    │
  │ Finished ───────────────────────────────────────►  │
  │ GET / (application data, AES-GCM) ──────────────►  │
  └── 1 RTT after TCP handshake (TLS 1.2 needed 2) ────┘`,
            points: [
              "Keys are derived with **HKDF** in a schedule: early secret → handshake secret → master secret, mixed with the transcript hash.",
              "If the server does not support the client's guessed group, it sends **HelloRetryRequest**, costing an extra round trip.",
              "Resumption uses a **PSK** from a previous session ticket; with 0-RTT the client sends data in its first flight."
            ]
          }
        },
        {
          id: "websockets", t: "WebSockets, polling & SSE", level: "mid",
          tldr: "WebSocket upgrades an HTTP connection into a long-lived, full-duplex message channel, the usual choice for real-time two-way features.",
          points: [
            "The client sends a normal HTTP/1.1 GET with `Upgrade: websocket`, `Connection: Upgrade` and a random `Sec-WebSocket-Key`. The server answers **101 Switching Protocols** with `Sec-WebSocket-Accept` (a SHA-1/Base64 of key + fixed GUID).",
            "After that the TCP connection carries **frames** (text, binary, ping/pong, close) in both directions. Client-to-server frames are **masked** to protect against cache poisoning in old proxies.",
            "URLs use `ws://` and `wss://` (TLS, ports 80/443). Always use `wss` in production.",
            "Alternatives: **short polling** (repeat requests), **long polling** (server holds the request until data arrives), **SSE** (`text/event-stream`, server → client only, auto-reconnect, works well with HTTP/2), **WebTransport** (over HTTP/3).",
            "Scaling concerns: connections are **stateful and long-lived**, so load balancers need WebSocket support and long idle timeouts, and you need a pub/sub backbone (Redis, Kafka) to fan out messages across server instances.",
            "Browsers do not enforce CORS on WebSockets; servers must **check the `Origin` header** and authenticate (cookie or token)."
          ],
          table: {
            head: ["Technique", "Direction", "Overhead", "Good for"],
            rows: [
              ["Short polling", "Client pulls", "High (request per poll)", "Rare updates, simplest setup"],
              ["Long polling", "Server push, emulated", "Medium", "Fallback when nothing else works"],
              ["SSE", "Server → client", "Low; plain HTTP", "Feeds, notifications, LLM token streaming"],
              ["WebSocket", "Full duplex", "Low after upgrade", "Chat, games, collaborative editing, trading"]
            ]
          },
          code: {
            title: "Handshake accept key and frame masking (RFC 6455 values) (py)", lang: "py",
            src: `import base64, hashlib

# RFC 6455: server proves it understood the WebSocket upgrade
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
client_key = "dGhlIHNhbXBsZSBub25jZQ=="          # Sec-WebSocket-Key from the RFC
accept = base64.b64encode(hashlib.sha1((client_key + GUID).encode()).digest()).decode()
print("Sec-WebSocket-Accept:", accept)

# Client-to-server frames are masked with a 4-byte key (XOR)
mask = bytes([0x37, 0xFA, 0x21, 0x3D])
payload = b"Hello"
masked = bytes(c ^ mask[i % 4] for i, c in enumerate(payload))
print(masked.hex(), bytes(c ^ mask[i % 4] for i, c in enumerate(masked)))`,
            out: `Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=
7f9f4d5158 b'Hello'`
          },
          tips: [
            "Send application-level **heartbeats** (ping/pong) so dead connections are detected and NAT/LB idle timers stay open.",
            "Plan for reconnects with backoff and message resume (last event ID), because mobile networks drop connections often."
          ],
          qa: [
            ["How does a WebSocket connection start?", "With an **HTTP Upgrade handshake**: the client sends GET with `Upgrade: websocket` and a random key; the server replies **101 Switching Protocols** with an accept hash of that key. From then on the same TCP connection speaks the WebSocket framing protocol in both directions."],
            ["WebSocket vs HTTP polling vs SSE: when do you use which?", "**WebSocket** for low-latency **two-way** traffic (chat, multiplayer, collaborative editing). **SSE** when only the **server pushes** (notifications, live scores, streaming AI responses); it is simpler and reconnects automatically. **Polling** for infrequent updates or very restricted environments."],
            ["How do you scale WebSocket servers horizontally?", "Use a load balancer that supports upgrades with long idle timeouts (sticky sessions are optional since a socket stays on one server anyway). Keep connection state small, and use a **pub/sub layer** (Redis, NATS, Kafka) so a message published on one node reaches users connected to other nodes. Watch file-descriptor limits and handle reconnect storms after deploys."]
          ]
        }
      ]
    },
    {
      g: "Infrastructure, security & the big picture",
      items: [
        {
          id: "proxies-lb-cdn", t: "Proxies, load balancers & CDNs", level: "mid",
          tldr: "A forward proxy acts for clients, a reverse proxy acts for servers; load balancers spread traffic over servers; CDNs cache content at edges close to users.",
          points: [
            "**Forward proxy**: clients are configured to send traffic through it. Used for corporate filtering, egress control, anonymity and caching. The server sees the proxy's IP.",
            "**Reverse proxy** (Nginx, HAProxy, Envoy): clients think it is the server. Used for **TLS termination**, load balancing, caching, compression, rate limiting, WAF and hiding backends. The original client IP is passed in `X-Forwarded-For` / `Forwarded` or the PROXY protocol.",
            "**L4 load balancer** routes by IP and port (TCP/UDP), very fast, does not see HTTP. **L7 load balancer** reads HTTP (path, host, headers, cookies) for smart routing, retries and sticky sessions.",
            "Algorithms: **round robin**, weighted round robin, **least connections**, least response time, **IP hash** and **consistent hashing** (stickiness that survives scaling). **Health checks** remove bad backends.",
            "**CDN**: a global network of edge servers (anycast or GeoDNS) that cache static and cacheable content close to users, cutting latency and origin load and absorbing DDoS. Controlled by `Cache-Control`, TTLs and purges.",
            "Global load balancing uses **DNS** (GeoDNS, latency-based) or **anycast** (same IP announced from many locations with BGP)."
          ],
          table: {
            head: ["", "Forward proxy", "Reverse proxy", "Load balancer", "CDN"],
            rows: [
              ["Acts for", "Clients", "Servers", "Servers", "Origin servers"],
              ["Who configures it", "Client side / org", "Server owner", "Server owner", "Site owner (DNS points to it)"],
              ["Main job", "Filter, hide, cache outbound", "TLS end, route, cache, protect", "Spread load, health checks", "Edge caching, latency, DDoS absorption"],
              ["Examples", "Squid, corporate proxy", "Nginx, Envoy, Caddy", "HAProxy, AWS ALB/NLB", "Cloudflare, Akamai, CloudFront"]
            ]
          },
          code: {
            title: "Round robin, least connections and consistent hashing (py)", lang: "py",
            src: `import bisect, hashlib, itertools

servers = ["s1", "s2", "s3"]

rr = itertools.cycle(servers)                      # round robin
print("round robin:", [next(rr) for _ in range(5)])

active = {"s1": 12, "s2": 3, "s3": 7}              # least connections
print("least conn:", min(active, key=active.get))

def h(key):
    return int(hashlib.md5(key.encode()).hexdigest(), 16)

class Ring:                                        # consistent hashing (sticky, cache-friendly)
    def __init__(self, nodes, vnodes=100):
        self.ring = sorted((h(f"{n}#{i}"), n) for n in nodes for i in range(vnodes))
        self.keys = [k for k, _ in self.ring]
    def node(self, key):
        i = bisect.bisect(self.keys, h(key)) % len(self.ring)
        return self.ring[i][1]

users = [f"user{i}" for i in range(1000)]
old, new = Ring(servers), Ring(servers + ["s4"])
moved = sum(old.node(u) != new.node(u) for u in users)
print(f"add s4: {moved / 10:.0f}% of keys moved (modulo hashing would move ~75%)")`,
            out: `round robin: ['s1', 's2', 's3', 's1', 's2']
least conn: s2
add s4: 23% of keys moved (modulo hashing would move ~75%)`
          },
          tips: [
            "A load balancer itself can be a single point of failure; run them in pairs (VRRP / floating IP) or use a managed, multi-zone service.",
            "Never trust `X-Forwarded-For` blindly; only accept it from your own proxies."
          ],
          qa: [
            ["Difference between a forward proxy and a reverse proxy?", "A **forward proxy** sits in front of **clients** and makes requests on their behalf (the server sees the proxy). A **reverse proxy** sits in front of **servers** and receives requests on their behalf (the client sees the proxy). Forward = control and privacy for users; reverse = security, TLS termination, caching and load balancing for services."],
            ["L4 vs L7 load balancing?", "An **L4** balancer works on TCP/UDP connections (IP and port): very fast, protocol-agnostic, but it cannot see URLs or headers. An **L7** balancer terminates HTTP, so it can route `/api` and `/static` differently, do header-based routing, retries, sticky cookies and auth, at a higher CPU cost."],
            ["How does a CDN make a site faster?", "Users are routed (anycast or GeoDNS) to the **nearest edge**, so TCP/TLS handshakes and cached responses come from a few milliseconds away instead of the origin. Cache hits never reach the origin, which cuts its load. CDNs also keep warm connections to the origin, compress and optimise content, and absorb DDoS traffic."]
          ]
        },
        {
          id: "security", t: "VPN, firewalls & common network attacks", level: "adv",
          tldr: "Firewalls filter traffic, VPNs tunnel it securely across untrusted networks, and the classic attacks (DDoS, MITM, DNS spoofing) target availability, confidentiality and name resolution.",
          points: [
            "**Firewall types**: **stateless packet filter** (rules on IP/port/protocol, e.g. cloud NACLs), **stateful** (tracks connections so return traffic is allowed automatically, e.g. security groups, iptables conntrack), **application / NGFW** (inspects L7, app awareness, IPS), **WAF** (HTTP-specific: SQLi, XSS rules).",
            "**VPN**: an encrypted **tunnel** that makes a remote network look local. **Site-to-site** links offices or a VPC; **remote access** connects a laptop. Protocols: **IPsec** (L3, IKEv2), **WireGuard** (UDP, modern, small), **OpenVPN / TLS VPNs**. Zero-trust access (ZTNA) increasingly replaces broad VPN access.",
            "**DDoS**: volumetric (UDP floods, **amplification** via DNS/NTP/memcached reflection with spoofed source IPs), protocol (**SYN flood**), application (HTTP floods). Mitigation: anycast scrubbing/CDN, rate limiting, SYN cookies, autoscaling, BCP 38 egress filtering at ISPs.",
            "**MITM**: attacker relays and reads traffic, via ARP spoofing, rogue Wi-Fi/evil twin, malicious proxies or BGP hijacks. Defence: **TLS with certificate validation**, **HSTS**, mTLS, DAI on switches.",
            "**DNS spoofing / cache poisoning**: forged responses make a resolver cache a wrong IP (Kaminsky attack). Defence: random **source ports + transaction IDs**, **DNSSEC**, DoH/DoT to trusted resolvers.",
            "Others to name: **IP spoofing**, **port scanning** (nmap), **session hijacking**, **SSL stripping**, **BGP hijacking** (RPKI helps)."
          ],
          table: {
            head: ["Attack", "Targets", "How it works", "Main defences"],
            rows: [
              ["DDoS / amplification", "Availability", "Botnets or spoofed small requests causing huge replies", "CDN/scrubbing, rate limits, anycast, close open resolvers"],
              ["SYN flood", "Server TCP state", "Many SYNs, never completing the handshake", "SYN cookies, bigger backlog, upstream filtering"],
              ["MITM / ARP spoofing", "Confidentiality, integrity", "Attacker inserts itself in the path", "TLS + HSTS, DAI, 802.1X, VPN on public Wi-Fi"],
              ["DNS cache poisoning", "Name resolution", "Forged answers win the race to the resolver", "DNSSEC, random ports/IDs, DoH/DoT"],
              ["SSL stripping", "Confidentiality", "Downgrades HTTPS links to HTTP", "HSTS (preload), HTTPS-only"]
            ]
          },
          tips: [
            "NAT is not a firewall, and a VPN does not make a compromised endpoint safe. Security is layered (**defence in depth**).",
            "Cloud: security groups are **stateful**, network ACLs are **stateless** (you must allow return traffic on ephemeral ports)."
          ],
          qa: [
            ["Difference between a stateful and a stateless firewall?", "A **stateless** firewall checks each packet against rules on its own (IP, port, protocol), so you must allow return traffic explicitly. A **stateful** firewall tracks connections in a state table, so replies to allowed outbound connections pass automatically and unsolicited packets are dropped. Stateful is safer and easier to configure; stateless is cheaper at very high rates."],
            ["What is a VPN and how does it work?", "A **Virtual Private Network** creates an **encrypted tunnel** between two endpoints over an untrusted network. Original packets are encrypted and **encapsulated** inside new packets (IPsec ESP, WireGuard UDP), so observers see only the tunnel endpoints. The remote side decapsulates and forwards them as if the client were on the private network."],
            ["How would you protect a public API from DDoS?", "Put it behind a **CDN / DDoS scrubbing** provider with anycast so volumetric floods are absorbed at the edge. Add a **WAF** and **rate limiting** per IP, token or API key, cache what you can, enable **SYN cookies**, autoscale behind a load balancer, and keep origin IPs hidden so attackers cannot bypass the edge."],
            ["What is DNS spoofing and how is it prevented?", "The attacker gets a resolver or client to accept a **forged DNS answer**, sending users to a malicious IP. It is done by racing forged replies (cache poisoning) or by controlling the network (rogue resolver). Prevention: **DNSSEC** signature validation, random **source ports and query IDs**, encrypted DNS (**DoH/DoT**) to a trusted resolver, and TLS so a wrong server cannot present a valid certificate."]
          ]
        },
        {
          id: "url-journey", t: "What happens when you type a URL", level: "adv",
          tldr: "Parse the URL, resolve the name with DNS, open TCP (or QUIC) and TLS, send the HTTP request through the network stack and routers, then receive, parse and render the response.",
          points: [
            "**1. Browser input**: decide if it is a URL or a search; apply **HSTS** (upgrade to https); check the service worker and HTTP **cache**.",
            "**2. DNS**: browser cache → OS cache / hosts file → recursive resolver → root → TLD → authoritative. The result may be a CDN edge IP.",
            "**3. Connection**: ARP for the default gateway, then the packets are routed hop by hop (NAT at the home router). **TCP 3-way handshake** to port 443, then **TLS 1.3** (SNI, certificate check, ALPN picks h2). With HTTP/3, a single **QUIC** handshake does both.",
            "**4. Request**: `GET /path` with Host, cookies and headers. It passes the CDN / load balancer / reverse proxy, then reaches the app server, which may hit caches and databases.",
            "**5. Response**: status, headers (Cache-Control, Set-Cookie, Content-Type), compressed body. Redirects (301/302) restart the flow.",
            "**6. Render**: parse HTML → DOM, CSS → CSSOM, run JS, build the render tree, layout, paint, composite. Extra resources reuse the same HTTP/2 connection."
          ],
          code: {
            title: "End-to-end flow", lang: "text",
            src: `https://shop.example.com/cart
  │ HSTS / cache check
  ▼
DNS  shop.example.com → 203.0.113.10       (UDP 53, or DoH 443)
  ▼
ARP  gateway 192.168.1.1 → aa:bb:cc:00:00:01
  ▼
TCP  SYN → SYN-ACK → ACK                    (1 RTT)
TLS  ClientHello → ServerHello…Finished     (1 RTT, TLS 1.3)
  ▼
HTTP GET /cart  Host: shop.example.com      (h2 stream 1)
  │  home router PAT → ISP → BGP paths → CDN edge → LB → app
  ▼
200 OK + HTML → parse → fetch CSS/JS/images → layout → paint`
          },
          tips: [
            "Adjust the depth to the role: frontend interviews go deep on rendering, backend on DNS/TCP/TLS/load balancers, SRE on routing and failure modes.",
            "Mention where things can fail and how you would debug each step: `dig`, `ping`/`traceroute`, `curl -v`, `openssl s_client`, browser DevTools network tab."
          ],
          qa: [
            ["What happens when you type a URL and press Enter?", "The browser parses the URL and checks **HSTS and caches**. It resolves the host with **DNS** (browser, OS, resolver, then root → TLD → authoritative). It opens a **TCP connection** (3-way handshake) and does a **TLS handshake**, verifying the certificate, or does both in one **QUIC** handshake for HTTP/3. It sends the **HTTP request**, which travels through NAT, routers (BGP across ISPs), the CDN and load balancer to the app server. The **response** comes back, and the browser **parses HTML, builds the DOM and CSSOM, runs JS, lays out and paints**, fetching sub-resources over the same connection."],
            ["How many round trips before the first byte of HTML?", "With a cold start on HTTPS over TCP: DNS (≥ 1 RTT to the resolver, more on cache misses) + **TCP 1 RTT** + **TLS 1.3 1 RTT** + **HTTP 1 RTT** ≈ 3 RTTs plus DNS. HTTP/3 merges transport and TLS, saving one; resumed connections with 0-RTT or a reused keep-alive connection save more."],
            ["The page is slow to load. How do you find which step is slow?", "Look at the **DevTools waterfall** or `curl -w` timings: DNS lookup, connect (TCP), TLS, time to first byte (server time) and download. A long DNS time points at the resolver or TTLs; slow connect/TLS points at distance (use a CDN) or no keep-alive; high TTFB points at the backend; slow download at size or bandwidth."]
          ],
          hood: {
            impl: "Each hop handles only its layer: switches look at MACs, routers at IPs, the NAT box at IP:port, the load balancer at TCP or HTTP, and only the endpoints see the decrypted HTTP.",
            diagram: `┌─────────┐   ┌────────┐   ┌──────┐   ┌──────────┐   ┌─────┐   ┌─────┐
│ Browser │──►│ Switch │──►│ Home │──►│ ISP / BGP│──►│ CDN │──►│ LB  │──► App
│ L7..L1  │   │  L2    │   │router│   │ routers  │   │edge │   │L4/L7│
└─────────┘   └────────┘   │ +PAT │   │   L3     │   │ L7  │   └─────┘
                           └──────┘   └──────────┘   └─────┘
MAC addrs:  rewritten at every L3 hop
IP addrs:   private → public at PAT, then unchanged to the edge
TLS:        ends at the CDN/LB (re-encrypted to the origin if configured)`,
            points: [
              "The TLS session usually terminates at the **CDN or load balancer**, which opens a separate (often pooled) connection to the origin.",
              "Each component can answer early: the browser cache, a service worker, the CDN cache or a reverse proxy cache may serve the response without touching the app.",
              "Anycast means the same CDN IP is announced from many cities; BGP brings users to the nearest one."
            ]
          }
        }
      ]
    }
  ]
});

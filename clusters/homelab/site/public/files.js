// Everything a visitor can read. An object is a directory, a string is a file.
// An array is a download: [path next to index.html].
// "# " starts a heading; [text](url) and bare URLs become links.
const FILES = {
  'about.md': `
# Christian DiRubbio
I'm a software engineer at AWS, working on Kubernetes networking for EKS.
Outside work I run a small cluster in my closet, which is where this page is hosted.
`,
  'contact.md': `
# Contact
GitHub   https://github.com/cdirubbio
`,
  'resume.pdf': ['resume.pdf'],
  debugging: {
    'README.md': `
# Debugging
Bugs I've tracked down in the open source parts of EKS networking, one per file.

black-holed-pods.md      one failed API call, and pods lose their route
false-alarm.md           a health check that raced pod startup
silent-console.md        a log that stopped after 15 minutes, for weeks
stuck-at-startup.md      a crash loop with nothing in the logs
throttled-by-nodes.md    300 nodes, 600 API calls a minute
works-on-my-mac.md       a bash script that only failed on Linux
`,
    'black-holed-pods.md': `
# One failed API call, and pods lose their route
When the VPC CNI starts, it sets up each network interface on the node. First it calls DescribeSubnets to check whether that interface's subnet is excluded.

If the call failed, setup stopped there. The interface stayed attached, but its routing rule and route table were never written, so a pod using one of its IPs could be black-holed.

To reproduce it, I denied DescribeSubnets on a test cluster, deleted the interface's routes and restarted the CNI. It retried, gave up and went into a crash loop.

# Fix
If the check fails, log it, treat the subnet as not excluded and finish the setup. With the same fault injected, the node came up Ready and the pod's traffic routed normally.

[amazon-vpc-cni-k8s #3843](https://github.com/aws/amazon-vpc-cni-k8s/pull/3843)
`,
    'false-alarm.md': `
# A health check that raced pod startup
The node monitoring agent was warning about missing IP rules on healthy nodes. It happened to about 2 in 200 pods when they started in bursts.

The CNI records a pod's IP as assigned 100 to 200 ms before it writes that pod's rule and route. A check that landed in the gap saw an IP with no route and reported it.

# Fix
When something looks missing, wait 2 seconds, look again and report only what's missing both times. A clean check costs nothing extra.

Over 1,054 pod starts there were no false alarms, and rules and routes I deleted by hand were still caught.

[eks-node-monitoring-agent #352](https://github.com/aws/eks-node-monitoring-agent/pull/352)
`,
    'silent-console.md': `
# A log that stopped after 15 minutes, for weeks
Some EKS Auto Mode nodes stopped writing diagnostics to the serial console about 15 minutes after boot and never resumed. The agent was otherwise healthy, so nothing reported it.

Writes to /dev/console had no timeout. If the terminal is paused, which any process with access to it can do, the write never returns and the logging loop waits forever.

I reproduced it by pausing the terminal with tcflow(TCOOFF). The old agent was silent for 1h44m.

# Fix
Give each write a 10 second deadline. If it passes, skip the rest of that cycle and try again on the next one. Output comes back by itself once the console does.

[eks-node-monitoring-agent #355](https://github.com/aws/eks-node-monitoring-agent/pull/355)
`,
    'stuck-at-startup.md': `
# A crash loop with nothing in the logs
If the VPC CNI was set to get credentials from the Pod Identity Agent, but the agent wasn't installed, the CNI hung at startup. Its liveness probe kept restarting it, and the logs just stopped with no error.

It was waiting on DescribeNetworkInterfaces, which was waiting for credentials that would never arrive.

# Fix
A 5 second timeout on the call. It now retries, and the log names the real problem:

  get identity: get credentials: request canceled,
  context deadline exceeded

[amazon-vpc-cni-k8s #3644](https://github.com/aws/amazon-vpc-cni-k8s/pull/3644)
`,
    'throttled-by-nodes.md': `
# 300 nodes, 600 API calls a minute
A new VPC CNI feature looked up security groups from every node, every 30 seconds. That's nothing on a small cluster. At 300 nodes it's 600 DescribeSecurityGroups calls a minute, enough to risk getting the account throttled.

# Fix
Turn the lookup off and go back to refreshing only the groups on the node's primary interface, while the design gets another look. Calls dropped from 600 a minute to nearly none.

[amazon-vpc-cni-k8s #3720](https://github.com/aws/amazon-vpc-cni-k8s/pull/3720)
`,
    'works-on-my-mac.md': `
# A bash script that only failed on Linux
This one was my own bug. kubectl-ekslogs worked on my Mac and quit after the first node on Linux.

  set -e
  node_index=0
  ((node_index++))

The last line returns the old value, 0, and bash treats an arithmetic result of 0 as a failure. Bash 4 and later exit there under set -e. macOS ships bash 3.2, which carries on.

# Fix
  ((node_index = node_index + 1))

[eks-node-monitoring-agent #113](https://github.com/aws/eks-node-monitoring-agent/pull/113)
`,
  },
  projects: {
    'kubectl-ekslogs.md': `
# kubectl-ekslogs
A kubectl plugin that collects log bundles from EKS nodes, without SSH:

  kubectl ekslogs ip-10-0-1-42.ec2.internal

I wrote it for my own clusters. The node agent could only upload logs to S3, so I first [added a way to keep them on the node](https://github.com/aws/eks-node-monitoring-agent/pull/58), where kubectl can fetch them. Then I [contributed the plugin](https://github.com/aws/eks-node-monitoring-agent/pull/69) to the AWS repo, where it lives now.

[Source](https://github.com/aws/eks-node-monitoring-agent/tree/main/tools/kubectl-ekslogs)
`,
    'this-site.md': `
# This site
A small shell in plain JavaScript, served by nginx on my homelab.
[Source and manifests](https://github.com/cdirubbio/homelab/tree/main/clusters/homelab/site)
`,
  },
  homelab: {
    'README.md': `
# Homelab
Six k3s nodes across two Proxmox hosts in my closet.

Network   Cilium
Storage   Longhorn
Deploys   Flux, from Git

[Homelab repo](https://github.com/cdirubbio/homelab)
[How it's set up, and how it got here](https://docmost.dirubbio.com/share/gprpwrqint/p/homelab-setup-EiV6H27C0Q)
`,
    'route.txt': `
# How your request reached this page
Your browser
 │  HTTPS
Cloudflare
 │  outbound tunnel
cloudflared
 │  plain HTTP inside the cluster
Service
 │  Cilium picks a pod in eBPF
nginx, in a pod in my closet
`,
  },
  '.hidden': `
You ran ls -a. We'd get along.
`,
};

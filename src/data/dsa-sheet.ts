import { DSAProblem } from "@/types/prep";

export const DSA_PATTERNS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Sliding Window",
  "Stack",
  "Binary Search",
  "Linked List",
  "Trees & BST",
  "Heaps / Priority Queue",
  "Backtracking",
  "Graphs",
  "1D & 2D DP",
  "Greedy & Intervals",
] as const;

export const PYTHON_OA_CHEATSHEET = [
  {
    title: "1. Recursion Limit & Fast I/O",
    code: `import sys
sys.setrecursionlimit(20000)
input = sys.stdin.readline  # For HackerRank/Codeforces/Mettl stdin OAs`,
    note: "Python defaults to 1000 stack frames—deep DFS/trees will throw RecursionError without this.",
  },
  {
    title: "2. Collections Trio (O(1) Hash/Queue Ops)",
    code: `from collections import Counter, defaultdict, deque
freq = Counter(nums)
adj = defaultdict(list)
q = deque([start])  # popleft() is O(1); list.pop(0) is O(N)!`,
    note: "Never use list.pop(0) for BFS—always use deque.popleft().",
  },
  {
    title: "3. Heaps (Min-Heap & Max-Heap)",
    code: `import heapq
heapq.heappush(h, x)        # Min-heap
heapq.heappush(h, -x)       # Max-heap trick: negate values
heapq.nlargest(k, nums)     # Quick Top-K`,
    note: "Python's heapq is min-heap only. Store tuples (priority, item) or negate numbers for max-heap.",
  },
  {
    title: "4. Binary Search with bisect",
    code: `from bisect import bisect_left, bisect_right
idx = bisect_left(arr, target)   # First index >= target
idx_r = bisect_right(arr, target) # First index > target`,
    note: "Saves 15 lines of bug-prone binary search on sorted arrays.",
  },
  {
    title: "5. Custom Sorting & Infinity",
    code: `intervals.sort(key=lambda x: (x[0], -x[1]))
INF = float("inf")
from functools import lru_cache
@lru_cache(None)
def dp(i, j): ...`,
    note: "@lru_cache(None) turns top-down recursion into instant memoized DP.",
  },
];

function p(
  id: string,
  title: string,
  slug: string,
  pattern: string,
  difficulty: "Easy" | "Medium" | "Hard",
  phase: "Dec" | "Jan" | "Feb",
  sourceSheets: string[],
  pythonTip: string,
  ncSlug?: string
): DSAProblem {
  return {
    id,
    title,
    pattern,
    difficulty,
    leetcodeUrl: `https://leetcode.com/problems/${slug}/`,
    explanationUrl: `https://neetcode.io/problems/${ncSlug || slug}`,
    explanationLabel: "NeetCode Guide",
    sourceSheets,
    pythonTip,
    phase,
  };
}

export const DSA_PROBLEMS: DSAProblem[] = [
  // 1. Arrays & Hashing (10)
  p("dsa-1", "Contains Duplicate", "contains-duplicate", "Arrays & Hashing", "Easy", "Dec", ["NeetCode", "IM100", "Sean"], "len(set(nums)) < len(nums)", "duplicate-integer"),
  p("dsa-2", "Valid Anagram", "valid-anagram", "Arrays & Hashing", "Easy", "Dec", ["NeetCode", "IM100"], "Counter(s) == Counter(t)", "is-anagram"),
  p("dsa-3", "Two Sum", "two-sum", "Arrays & Hashing", "Easy", "Dec", ["NeetCode", "IM100", "Striver", "Sean"], "Store val->idx in dict as you scan", "two-integer-sum"),
  p("dsa-4", "Group Anagrams", "group-anagrams", "Arrays & Hashing", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "defaultdict(list) keyed by 26-tuple count", "anagram-groups"),
  p("dsa-5", "Top K Frequent Elements", "top-k-frequent-elements", "Arrays & Hashing", "Medium", "Dec", ["NeetCode", "IM100"], "Bucket sort array of size len(nums)+1 for O(N)", "top-k-elements-in-list"),
  p("dsa-6", "Product of Array Except Self", "product-of-array-except-self", "Arrays & Hashing", "Medium", "Dec", ["NeetCode", "IM100", "Sean"], "Two passes: prefix then postfix scalar", "products-of-array-discluding-self"),
  p("dsa-7", "Valid Sudoku", "valid-sudoku", "Arrays & Hashing", "Medium", "Dec", ["NeetCode"], "Track seen sets for rows[r], cols[c], boxes[(r//3,c//3)]", "valid-sudoku"),
  p("dsa-8", "Longest Consecutive Sequence", "longest-consecutive-sequence", "Arrays & Hashing", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "Convert to set; only start counting if (x-1) not in set", "longest-consecutive-sequence"),
  p("dsa-9", "Subarray Sum Equals K", "subarray-sum-equals-k", "Arrays & Hashing", "Medium", "Dec", ["Striver", "AlgoMaster"], "Prefix sum frequency dict: {0: 1}", "subarray-sum-equals-k"),
  p("dsa-10", "Majority Element", "majority-element", "Arrays & Hashing", "Easy", "Dec", ["IM100", "Striver"], "Boyer-Moore voting: count + candidate in O(1) space", "majority-element"),

  // 2. Two Pointers (6)
  p("dsa-11", "Valid Palindrome", "valid-palindrome", "Two Pointers", "Easy", "Dec", ["NeetCode", "IM100"], "Use c.isalnum() and two pointers l, r", "is-palindrome"),
  p("dsa-12", "Two Sum II - Input Array Is Sorted", "two-sum-ii-input-array-is-sorted", "Two Pointers", "Medium", "Dec", ["NeetCode", "Sean"], "Converge l=0, r=n-1 based on sum", "two-integer-sum-ii"),
  p("dsa-13", "3Sum", "3sum", "Two Pointers", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "nums.sort(); skip duplicate i and l pointers", "three-integer-sum"),
  p("dsa-14", "Container With Most Water", "container-with-most-water", "Two Pointers", "Medium", "Dec", ["NeetCode", "IM100"], "Move the pointer with the smaller height", "max-water-container"),
  p("dsa-15", "Move Zeroes", "move-zeroes", "Two Pointers", "Easy", "Dec", ["Striver", "AlgoMaster"], "Slow write pointer swaps non-zero elements forward", "move-zeroes"),
  p("dsa-16", "Trapping Rain Water", "trapping-rain-water", "Two Pointers", "Hard", "Jan", ["NeetCode", "IM100", "Striver"], "Track leftMax & rightMax; advance smaller side", "trapping-rain-water"),

  // 3. Sliding Window (6)
  p("dsa-17", "Best Time to Buy and Sell Stock", "best-time-to-buy-and-sell-stock", "Sliding Window", "Easy", "Dec", ["NeetCode", "IM100", "Striver", "Sean"], "Track min_price so far, update max(profit)", "buy-and-sell-crypto"),
  p("dsa-18", "Longest Substring Without Repeating Characters", "longest-substring-without-repeating-characters", "Sliding Window", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "Set or last_seen dict; shrink l when char repeats", "longest-substring-without-duplicates"),
  p("dsa-19", "Longest Repeating Character Replacement", "longest-repeating-character-replacement", "Sliding Window", "Medium", "Dec", ["NeetCode", "Sean"], "Window valid while (r - l + 1) - max_freq <= k", "longest-repeating-substring-with-replacement"),
  p("dsa-20", "Permutation in String", "permutation-in-string", "Sliding Window", "Medium", "Dec", ["NeetCode"], "Fixed-size window of len(s1) with 26-char count match", "permutation-string"),
  p("dsa-21", "Minimum Window Substring", "minimum-window-substring", "Sliding Window", "Hard", "Feb", ["NeetCode", "IM100", "Striver"], "Track have == need count instead of scanning dict", "minimum-window-with-characters"),
  p("dsa-22", "Sliding Window Maximum", "sliding-window-maximum", "Sliding Window", "Hard", "Feb", ["NeetCode", "Striver"], "Monotonic decreasing deque storing indices", "sliding-window-maximum"),

  // 4. Stack (6)
  p("dsa-23", "Valid Parentheses", "valid-parentheses", "Stack", "Easy", "Dec", ["NeetCode", "IM100", "Striver"], "Map closing -> opening bracket; check stack", "validate-parentheses"),
  p("dsa-24", "Min Stack", "min-stack", "Stack", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "Store pairs (val, min_so_far) or parallel min_stack", "minimum-stack"),
  p("dsa-25", "Evaluate Reverse Polish Notation", "evaluate-reverse-polish-notation", "Stack", "Medium", "Dec", ["NeetCode"], "Careful: int(a / b) truncates toward zero in Python (not //)", "evaluate-reverse-polish-notation"),
  p("dsa-26", "Daily Temperatures", "daily-temperatures", "Stack", "Medium", "Dec", ["NeetCode", "AlgoMaster"], "Monotonic decreasing stack of (temp, idx)", "daily-temperatures"),
  p("dsa-27", "Car Fleet", "car-fleet", "Stack", "Medium", "Jan", ["NeetCode"], "Sort by pos descending; compare arrival times", "car-fleet"),
  p("dsa-28", "Largest Rectangle in Histogram", "largest-rectangle-in-histogram", "Stack", "Hard", "Feb", ["NeetCode", "Striver"], "Increasing stack of (start_idx, height)", "largest-rectangle-in-histogram"),

  // 5. Binary Search (6)
  p("dsa-29", "Binary Search", "binary-search", "Binary Search", "Easy", "Dec", ["NeetCode", "IM100", "Striver"], "m = l + (r - l) // 2; verify bounds", "binary-search"),
  p("dsa-30", "Search a 2D Matrix", "search-a-2d-matrix", "Binary Search", "Medium", "Dec", ["NeetCode", "Striver"], "Treat m*n grid as flat 1D array: r=mid//cols, c=mid%cols", "search-2d-matrix"),
  p("dsa-31", "Koko Eating Bananas", "koko-eating-bananas", "Binary Search", "Medium", "Dec", ["NeetCode", "Striver"], "Binary search on answer speed k in [1, max(piles)]", "eating-bananas"),
  p("dsa-32", "Find Minimum in Rotated Sorted Array", "find-minimum-in-rotated-sorted-array", "Binary Search", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "Compare nums[mid] with nums[r] to discard sorted half", "find-minimum-in-rotated-sorted-array"),
  p("dsa-33", "Search in Rotated Sorted Array", "search-in-rotated-sorted-array", "Binary Search", "Medium", "Dec", ["NeetCode", "IM100", "Striver"], "Identify which half is sorted, then check target range", "find-target-in-rotated-sorted-array"),
  p("dsa-34", "Median of Two Sorted Arrays", "median-of-two-sorted-arrays", "Binary Search", "Hard", "Feb", ["NeetCode", "Striver"], "Binary search partition on shorter array", "median-of-two-sorted-arrays"),

  // 6. Linked List (7)
  p("dsa-35", "Reverse Linked List", "reverse-linked-list", "Linked List", "Easy", "Dec", ["NeetCode", "IM100", "Striver", "Sean"], "prev, curr = None, head; swap pointers iteratively", "reverse-a-linked-list"),
  p("dsa-36", "Merge Two Sorted Lists", "merge-two-sorted-lists", "Linked List", "Easy", "Dec", ["NeetCode", "IM100", "Striver"], "Use dummy = ListNode() to avoid head edge cases", "merge-two-sorted-linked-lists"),
  p("dsa-37", "Linked List Cycle", "linked-list-cycle", "Linked List", "Easy", "Dec", ["NeetCode", "IM100", "Striver", "Sean"], "Floyd's fast/slow pointers: while fast and fast.next", "linked-list-cycle-detection"),
  p("dsa-38", "Reorder List", "reorder-list", "Linked List", "Medium", "Jan", ["NeetCode", "IM100"], "Find mid -> reverse 2nd half -> interleave merge", "reorder-linked-list"),
  p("dsa-39", "Remove Nth Node From End of List", "remove-nth-node-from-end-of-list", "Linked List", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Dummy node + advance fast by n steps first", "remove-node-from-end-of-linked-list"),
  p("dsa-40", "Copy List with Random Pointer", "copy-list-with-random-pointer", "Linked List", "Medium", "Jan", ["NeetCode", "Striver"], "Two-pass dict mapping old_node -> new_node", "copy-linked-list-with-random-pointer"),
  p("dsa-41", "LRU Cache", "lru-cache", "Linked List", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Dict + Doubly Linked List (or OrderedDict.move_to_end)", "lru-cache"),

  // 7. Trees & BST (12)
  p("dsa-42", "Invert Binary Tree", "invert-binary-tree", "Trees & BST", "Easy", "Dec", ["NeetCode", "IM100", "Sean"], "Swap root.left, root.right recursively", "invert-a-binary-tree"),
  p("dsa-43", "Maximum Depth of Binary Tree", "maximum-depth-of-binary-tree", "Trees & BST", "Easy", "Dec", ["NeetCode", "IM100", "Striver"], "1 + max(dfs(left), dfs(right))", "depth-of-binary-tree"),
  p("dsa-44", "Diameter of Binary Tree", "diameter-of-binary-tree", "Trees & BST", "Easy", "Dec", ["NeetCode", "Striver", "Sean"], "Track global self.res = max(res, left + right)", "binary-tree-diameter"),
  p("dsa-45", "Balanced Binary Tree", "balanced-binary-tree", "Trees & BST", "Easy", "Jan", ["NeetCode", "Striver"], "Return (is_balanced, height) tuple bottom-up in O(N)", "balanced-binary-tree"),
  p("dsa-46", "Same Tree", "same-tree", "Trees & BST", "Easy", "Jan", ["NeetCode", "Sean"], "Check both None, one None, val equality + children", "same-binary-tree"),
  p("dsa-47", "Subtree of Another Tree", "subtree-of-another-tree", "Trees & BST", "Easy", "Jan", ["NeetCode", "IM100"], "Combine sameTree helper with DFS", "subtree-of-a-binary-tree"),
  p("dsa-48", "Lowest Common Ancestor of a BST", "lowest-common-ancestor-of-a-binary-search-tree", "Trees & BST", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Split point where p and q diverge around curr.val", "lowest-common-ancestor-in-binary-search-tree"),
  p("dsa-49", "Binary Tree Level Order Traversal", "binary-tree-level-order-traversal", "Trees & BST", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "BFS with deque; loop for _ in range(len(q))", "level-order-traversal-of-binary-tree"),
  p("dsa-50", "Binary Tree Right Side View", "binary-tree-right-side-view", "Trees & BST", "Medium", "Jan", ["NeetCode", "Striver"], "Level order BFS keeping last node in each level", "binary-tree-right-side-view"),
  p("dsa-51", "Validate Binary Search Tree", "validate-binary-search-tree", "Trees & BST", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Pass (low, high) bounds down recursion", "valid-binary-search-tree"),
  p("dsa-52", "Kth Smallest Element in a BST", "kth-smallest-element-in-a-bst", "Trees & BST", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Iterative inorder traversal; decrement k on pop", "kth-smallest-integer-in-bst"),
  p("dsa-53", "Construct Binary Tree from Preorder and Inorder Traversal", "construct-binary-tree-from-preorder-and-inorder-traversal", "Trees & BST", "Medium", "Jan", ["NeetCode", "Striver"], "Index map on inorder to slice left/right subtrees in O(N)", "binary-tree-from-preorder-and-inorder-traversal"),

  // 8. Heaps / Priority Queue (5)
  p("dsa-54", "Kth Largest Element in a Stream", "kth-largest-element-in-a-stream", "Heaps / Priority Queue", "Easy", "Jan", ["NeetCode"], "Keep min-heap of size k; top is kth largest", "kth-largest-integer-in-a-stream"),
  p("dsa-55", "K Closest Points to Origin", "k-closest-points-to-origin", "Heaps / Priority Queue", "Medium", "Jan", ["NeetCode", "Sean"], "Push (x*x + y*y, x, y) into min-heap", "k-closest-points-to-origin"),
  p("dsa-56", "Kth Largest Element in an Array", "kth-largest-element-in-an-array", "Heaps / Priority Queue", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Min-heap of size k in O(N log k)", "kth-largest-element-in-an-array"),
  p("dsa-57", "Task Scheduler", "task-scheduler", "Heaps / Priority Queue", "Medium", "Jan", ["NeetCode", "Sean"], "Max-heap of counts + cooldown deque (count, ready_time)", "task-scheduling"),
  p("dsa-58", "Find Median from Data Stream", "find-median-from-data-stream", "Heaps / Priority Queue", "Hard", "Feb", ["NeetCode", "IM100", "Striver"], "Two heaps: max-heap small (negated), min-heap large", "find-median-in-a-data-stream"),

  // 9. Backtracking (6)
  p("dsa-59", "Subsets", "subsets", "Backtracking", "Medium", "Jan", ["NeetCode", "Striver", "Sean"], "DFS with include/exclude branch; append path.copy()", "subsets"),
  p("dsa-60", "Combination Sum", "combination-sum", "Backtracking", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Pass index i (can reuse) vs i+1 (skip)", "combination-target-sum"),
  p("dsa-61", "Permutations", "permutations", "Backtracking", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Track used boolean array or swap in-place", "permutations"),
  p("dsa-62", "Subsets II", "subsets-ii", "Backtracking", "Medium", "Feb", ["NeetCode", "Striver"], "Sort first; skip nums[i] == nums[i-1] on exclude branch", "subsets-ii"),
  p("dsa-63", "Word Search", "word-search", "Backtracking", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Mark board[r][c] = '#' in-place, restore after DFS", "search-for-word"),
  p("dsa-64", "N-Queens", "n-queens", "Backtracking", "Hard", "Feb", ["NeetCode", "Striver"], "Track cols, posDiag (r+c), negDiag (r-c) sets", "n-queens"),

  // 10. Graphs (10)
  p("dsa-65", "Number of Islands", "number-of-islands", "Graphs", "Medium", "Jan", ["NeetCode", "IM100", "Striver", "Sean"], "Sink visited '1' cells to '0' via BFS/DFS", "count-number-of-islands"),
  p("dsa-66", "Max Area of Island", "max-area-of-island", "Graphs", "Medium", "Jan", ["NeetCode"], "Return 1 + sum of 4-directional DFS", "max-area-of-island"),
  p("dsa-67", "Clone Graph", "clone-graph", "Graphs", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "old_to_new dict prevents infinite cycles", "clone-graph"),
  p("dsa-68", "Rotting Oranges", "rotting-oranges", "Graphs", "Medium", "Jan", ["NeetCode", "Striver"], "Multi-source BFS pushing all initial rotten cells into deque", "rotting-fruit"),
  p("dsa-69", "Pacific Atlantic Water Flow", "pacific-atlantic-water-flow", "Graphs", "Medium", "Feb", ["NeetCode", "IM100"], "Reverse DFS inward from ocean borders into two sets", "pacific-atlantic-water-flow"),
  p("dsa-70", "Course Schedule", "course-schedule", "Graphs", "Medium", "Jan", ["NeetCode", "IM100", "Striver", "Sean"], "Kahn's BFS topological sort or 3-color cycle DFS", "course-schedule"),
  p("dsa-71", "Course Schedule II", "course-schedule-ii", "Graphs", "Medium", "Jan", ["NeetCode", "Striver"], "Kahn's indegree=0 queue appends order directly", "course-schedule-ii"),
  p("dsa-72", "Number of Connected Components in an Undirected Graph", "number-of-provinces", "Graphs", "Medium", "Jan", ["NeetCode", "Striver"], "Union-Find with path compression + rank", "count-connected-components"),
  p("dsa-73", "Network Delay Time", "network-delay-time", "Graphs", "Medium", "Feb", ["NeetCode", "Striver"], "Dijkstra with heapq((dist, node)) + visited set", "network-delay-time"),
  p("dsa-74", "Word Ladder", "word-ladder", "Graphs", "Hard", "Feb", ["NeetCode", "Striver"], "Build pattern bucket dict ('h*t': ['hot','hit']) for BFS", "word-ladder"),

  // 11. 1D & 2D Dynamic Programming (10)
  p("dsa-75", "Climbing Stairs", "climbing-stairs", "1D & 2D DP", "Easy", "Jan", ["NeetCode", "IM100", "Striver", "Sean"], "Fibonacci rolling variables a, b", "climbing-stairs"),
  p("dsa-76", "House Robber", "house-robber", "1D & 2D DP", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "rob1, rob2 = rob2, max(n + rob1, rob2)", "house-robber"),
  p("dsa-77", "House Robber II", "house-robber-ii", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "Striver"], "max(helper(nums[1:]), helper(nums[:-1]))", "house-robber-ii"),
  p("dsa-78", "Longest Palindromic Substring", "longest-palindromic-substring", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "Expand around center for odd & even lengths", "longest-palindromic-substring"),
  p("dsa-79", "Coin Change", "coin-change", "1D & 2D DP", "Medium", "Jan", ["NeetCode", "IM100", "Striver"], "Bottom-up dp[a] = min(dp[a], 1 + dp[a - c])", "coin-change"),
  p("dsa-80", "Maximum Product Subarray", "maximum-product-subarray", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "Track both curMax and curMin (negatives flip signs)", "maximum-product-subarray"),
  p("dsa-81", "Word Break", "word-break", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "IM100"], "dp[i] True if any word matches s[i:i+len(w)] and dp[i+len(w)]", "word-break"),
  p("dsa-82", "Longest Increasing Subsequence", "longest-increasing-subsequence", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "O(N^2) DP or O(N log N) patience sorting with bisect_left", "longest-increasing-subsequence"),
  p("dsa-83", "Unique Paths", "unique-paths", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "1D row DP rolling bottom-up", "count-paths"),
  p("dsa-84", "Longest Common Subsequence", "longest-common-subsequence", "1D & 2D DP", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "2D table or @lru_cache(None) on (i, j)", "longest-common-subsequence"),

  // 12. Greedy & Intervals (6)
  p("dsa-85", "Maximum Subarray", "maximum-subarray", "Greedy & Intervals", "Medium", "Dec", ["NeetCode", "IM100", "Striver", "Sean"], "Kadane: cur = max(n, cur + n); best = max(best, cur)", "maximum-subarray"),
  p("dsa-86", "Jump Game", "jump-game", "Greedy & Intervals", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "Shift goal index backward from n-1", "jump-game"),
  p("dsa-87", "Insert Interval", "insert-interval", "Greedy & Intervals", "Medium", "Feb", ["NeetCode", "IM100", "Striver"], "Append non-overlapping before, merge overlapping, append rest", "insert-new-interval"),
  p("dsa-88", "Merge Intervals", "merge-intervals", "Greedy & Intervals", "Medium", "Jan", ["NeetCode", "IM100", "Striver", "Sean"], "Sort by start; merge if cur[0] <= res[-1][1]", "merge-intervals"),
  p("dsa-89", "Non-overlapping Intervals", "non-overlapping-intervals", "Greedy & Intervals", "Medium", "Feb", ["NeetCode", "Striver"], "Sort by start; on overlap keep smaller end", "non-overlapping-intervals"),
  p("dsa-90", "Gas Station", "gas-station", "Greedy & Intervals", "Medium", "Feb", ["NeetCode", "AlgoMaster"], "If sum(gas) >= sum(cost), reset start whenever tank < 0", "gas-station"),
];

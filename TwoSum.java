import java.util.HashMap;

public class TwoSum {
 
     public int[] twoSum(int[] nums, int target) {
     HashMap<Integer, Integer> mapNumIndex = new HashMap<>();

     for(int i=0; i < nums.length; i++) {
        int j = target - nums[i];
        var numTargetIndex = mapNumIndex.get(j);
        if(numTargetIndex != null) {
            return new int[] { numTargetIndex, i};
        }
        mapNumIndex.put(nums[i], i);
     }
     return new int[0];
    }

     public int[] twoSumSorted(int[] numbers, int target) {
        
        int left =0;
        int right = numbers.length -1;

        while(left <= right) {
            int sum = numbers[left] + numbers[right];
            if(sum == target) {
                return new int[]{left+1, right + 1 };
            } else if(sum < target) {
                left++;
            } else {
                right--;

            }
        }
        return new int[0];
    }
}
